"""
Multimodal Neural Encoder
Fuses EEG, EMG, HRV, GSR, and eye-tracking data into smooth embeddings
Architecture: 1D CNN → Transformer → Cross-Modal Attention Fusion
"""

import torch
import torch.nn as nn
import torch.nn.functional as F
from typing import Dict, Optional, Tuple
import math


class PositionalEncoding(nn.Module):
    """Sinusoidal positional encoding for temporal sequences"""
    
    def __init__(self, d_model: int, max_len: int = 5000):
        super().__init__()
        
        position = torch.arange(max_len).unsqueeze(1)
        div_term = torch.exp(torch.arange(0, d_model, 2) * (-math.log(10000.0) / d_model))
        
        pe = torch.zeros(max_len, 1, d_model)
        pe[:, 0, 0::2] = torch.sin(position * div_term)
        pe[:, 0, 1::2] = torch.cos(position * div_term)
        
        self.register_buffer('pe', pe)
    
    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Args:
            x: Tensor of shape (seq_len, batch, d_model)
        """
        return x + self.pe[:x.size(0)]


class TemporalConvBlock(nn.Module):
    """1D Convolutional block for temporal feature extraction"""
    
    def __init__(self, in_channels: int, out_channels: int, kernel_size: int, dropout: float = 0.1):
        super().__init__()
        
        self.conv = nn.Conv1d(
            in_channels, out_channels, kernel_size,
            padding=kernel_size // 2
        )
        self.bn = nn.BatchNorm1d(out_channels)
        self.dropout = nn.Dropout(dropout)
        self.activation = nn.GELU()
        
        # Residual connection
        self.residual = nn.Conv1d(in_channels, out_channels, 1) if in_channels != out_channels else nn.Identity()
    
    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Args:
            x: (batch, channels, time)
        Returns:
            (batch, out_channels, time)
        """
        identity = self.residual(x)
        
        out = self.conv(x)
        out = self.bn(out)
        out = self.activation(out)
        out = self.dropout(out)
        
        return out + identity


class ModalityEncoder(nn.Module):
    """Encodes a single modality using temporal convolutions"""
    
    def __init__(
        self,
        in_channels: int,
        embed_dim: int,
        cnn_channels: list,
        cnn_kernels: list,
        dropout: float = 0.1
    ):
        super().__init__()
        
        layers = []
        prev_channels = in_channels
        
        for out_channels, kernel in zip(cnn_channels, cnn_kernels):
            layers.append(TemporalConvBlock(prev_channels, out_channels, kernel, dropout))
            prev_channels = out_channels
        
        self.conv_stack = nn.Sequential(*layers)
        self.proj = nn.Linear(cnn_channels[-1], embed_dim)
        self.layer_norm = nn.LayerNorm(embed_dim)
    
    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Args:
            x: (batch, channels, time)
        Returns:
            (batch, time, embed_dim)
        """
        x = self.conv_stack(x)  # (batch, cnn_channels[-1], time)
        x = x.transpose(1, 2)    # (batch, time, cnn_channels[-1])
        x = self.proj(x)         # (batch, time, embed_dim)
        x = self.layer_norm(x)
        return x


class CrossModalAttention(nn.Module):
    """Cross-attention fusion across modalities"""
    
    def __init__(self, embed_dim: int, num_heads: int = 8, dropout: float = 0.1):
        super().__init__()
        
        self.multihead_attn = nn.MultiheadAttention(
            embed_dim, num_heads, dropout=dropout, batch_first=True
        )
        self.layer_norm1 = nn.LayerNorm(embed_dim)
        self.layer_norm2 = nn.LayerNorm(embed_dim)
        
        self.ffn = nn.Sequential(
            nn.Linear(embed_dim, embed_dim * 4),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(embed_dim * 4, embed_dim),
            nn.Dropout(dropout)
        )
    
    def forward(self, query: torch.Tensor, key: torch.Tensor, value: torch.Tensor) -> torch.Tensor:
        """
        Args:
            query, key, value: (batch, seq_len, embed_dim)
        """
        # Cross-attention
        attn_out, _ = self.multihead_attn(query, key, value)
        x = self.layer_norm1(query + attn_out)
        
        # FFN
        ffn_out = self.ffn(x)
        x = self.layer_norm2(x + ffn_out)
        
        return x


class MultimodalEncoder(nn.Module):
    """
    Complete multimodal encoder for Aurora
    
    Inputs: EEG, EMG, HRV, GSR, Eye Tracking
    Output: Unified embedding z_t ∈ R^D
    """
    
    def __init__(
        self,
        eeg_channels: int = 64,
        emg_channels: int = 8,
        hrv_dim: int = 1,
        gsr_dim: int = 1,
        eye_dim: int = 4,
        sequence_length: int = 256,
        embedding_dim: int = 128,
        cnn_channels: list = None,
        cnn_kernels: list = None,
        transformer_layers: int = 4,
        transformer_heads: int = 8,
        transformer_ff_dim: int = 512,
        dropout: float = 0.1
    ):
        super().__init__()
        
        if cnn_channels is None:
            cnn_channels = [64, 128, 256]
        if cnn_kernels is None:
            cnn_kernels = [7, 5, 3]
        
        self.embedding_dim = embedding_dim
        self.sequence_length = sequence_length
        
        # Modality-specific encoders
        self.eeg_encoder = ModalityEncoder(eeg_channels, embedding_dim, cnn_channels, cnn_kernels, dropout)
        self.emg_encoder = ModalityEncoder(emg_channels, embedding_dim, cnn_channels, cnn_kernels, dropout)
        self.bio_encoder = ModalityEncoder(hrv_dim + gsr_dim, embedding_dim, cnn_channels, cnn_kernels, dropout)
        self.eye_encoder = ModalityEncoder(eye_dim, embedding_dim, cnn_channels, cnn_kernels, dropout)
        
        # Positional encoding
        self.pos_encoder = PositionalEncoding(embedding_dim, max_len=sequence_length)
        
        # Transformer for temporal dependencies
        encoder_layer = nn.TransformerEncoderLayer(
            d_model=embedding_dim,
            nhead=transformer_heads,
            dim_feedforward=transformer_ff_dim,
            dropout=dropout,
            activation='gelu',
            batch_first=True,
            norm_first=True
        )
        self.transformer = nn.TransformerEncoder(encoder_layer, num_layers=transformer_layers)
        
        # Cross-modal fusion
        self.cross_attn_eeg_emg = CrossModalAttention(embedding_dim, transformer_heads, dropout)
        self.cross_attn_bio_eye = CrossModalAttention(embedding_dim, transformer_heads, dropout)
        self.final_fusion = CrossModalAttention(embedding_dim, transformer_heads, dropout)
        
        # Final projection
        self.output_proj = nn.Sequential(
            nn.Linear(embedding_dim, embedding_dim),
            nn.LayerNorm(embedding_dim),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(embedding_dim, embedding_dim)
        )
        
        # For reconstruction loss (optional)
        self.decoder = nn.Linear(embedding_dim, eeg_channels)
    
    def encode_modalities(
        self,
        eeg: torch.Tensor,
        emg: torch.Tensor,
        hrv: torch.Tensor,
        gsr: torch.Tensor,
        eye: torch.Tensor
    ) -> Dict[str, torch.Tensor]:
        """
        Encode each modality independently
        
        Args:
            eeg: (batch, eeg_channels, time)
            emg: (batch, emg_channels, time)
            hrv: (batch, 1, time)
            gsr: (batch, 1, time)
            eye: (batch, eye_dim, time)
        
        Returns:
            Dict of modality embeddings: (batch, time, embed_dim)
        """
        bio = torch.cat([hrv, gsr], dim=1)  # Combine biometrics
        
        return {
            'eeg': self.eeg_encoder(eeg),
            'emg': self.emg_encoder(emg),
            'bio': self.bio_encoder(bio),
            'eye': self.eye_encoder(eye)
        }
    
    def fuse_modalities(self, modality_embeds: Dict[str, torch.Tensor]) -> torch.Tensor:
        """
        Fuse modality embeddings via cross-attention
        
        Args:
            modality_embeds: Dict of (batch, time, embed_dim)
        
        Returns:
            Fused embedding (batch, time, embed_dim)
        """
        eeg = modality_embeds['eeg']
        emg = modality_embeds['emg']
        bio = modality_embeds['bio']
        eye = modality_embeds['eye']
        
        # Stage 1: Neural signals (EEG ↔ EMG)
        eeg_emg = self.cross_attn_eeg_emg(eeg, emg, emg)
        
        # Stage 2: Physiological signals (Bio ↔ Eye)
        bio_eye = self.cross_attn_bio_eye(bio, eye, eye)
        
        # Stage 3: Final fusion
        fused = self.final_fusion(eeg_emg, bio_eye, bio_eye)
        
        return fused
    
    def forward(
        self,
        eeg: torch.Tensor,
        emg: torch.Tensor,
        hrv: torch.Tensor,
        gsr: torch.Tensor,
        eye: torch.Tensor,
        return_modality_embeds: bool = False
    ) -> Tuple[torch.Tensor, Optional[Dict]]:
        """
        Full forward pass
        
        Args:
            eeg: (batch, eeg_channels, time)
            emg: (batch, emg_channels, time)
            hrv: (batch, 1, time)
            gsr: (batch, 1, time)
            eye: (batch, eye_dim, time)
            return_modality_embeds: Whether to return intermediate embeddings
        
        Returns:
            z: Final embedding (batch, embed_dim) - averaged over time
            Optional[Dict]: Modality embeddings if requested
        """
        # Encode modalities
        modality_embeds = self.encode_modalities(eeg, emg, hrv, gsr, eye)
        
        # Fuse modalities
        fused = self.fuse_modalities(modality_embeds)  # (batch, time, embed_dim)
        
        # Add positional encoding and apply transformer
        fused = fused.transpose(0, 1)  # (time, batch, embed_dim) for pos_encoder
        fused = self.pos_encoder(fused)
        fused = fused.transpose(0, 1)  # back to (batch, time, embed_dim)
        
        fused = self.transformer(fused)
        
        # Global average pooling over time
        z = fused.mean(dim=1)  # (batch, embed_dim)
        
        # Final projection
        z = self.output_proj(z)
        
        if return_modality_embeds:
            return z, modality_embeds
        
        return z, None
    
    def reconstruct(self, z: torch.Tensor) -> torch.Tensor:
        """Reconstruct EEG for reconstruction loss"""
        return self.decoder(z)


class ContrastiveLoss(nn.Module):
    """NT-Xent contrastive loss for temporal consistency"""
    
    def __init__(self, temperature: float = 0.5):
        super().__init__()
        self.temperature = temperature
    
    def forward(self, z1: torch.Tensor, z2: torch.Tensor) -> torch.Tensor:
        """
        Args:
            z1, z2: Embeddings from adjacent time windows (batch, embed_dim)
        """
        batch_size = z1.shape[0]
        
        # Normalize
        z1 = F.normalize(z1, dim=1)
        z2 = F.normalize(z2, dim=1)
        
        # Concatenate
        z = torch.cat([z1, z2], dim=0)  # (2*batch, embed_dim)
        
        # Similarity matrix
        sim = torch.mm(z, z.T) / self.temperature  # (2*batch, 2*batch)
        
        # Mask out self-similarity
        mask = torch.eye(2 * batch_size, device=z.device).bool()
        sim.masked_fill_(mask, float('-inf'))
        
        # Positive pairs: (i, i+batch)
        labels = torch.cat([
            torch.arange(batch_size, 2 * batch_size),
            torch.arange(batch_size)
        ], dim=0).to(z.device)
        
        loss = F.cross_entropy(sim, labels)
        return loss


class SmoothnessLoss(nn.Module):
    """Temporal smoothness regularization"""
    
    def forward(self, embeddings: torch.Tensor) -> torch.Tensor:
        """
        Args:
            embeddings: Sequence of embeddings (batch, time, embed_dim)
        """
        # L2 distance between consecutive embeddings
        diff = embeddings[:, 1:] - embeddings[:, :-1]
        smoothness = (diff ** 2).sum(dim=-1).mean()
        return smoothness


def create_encoder(config=None):
    """Factory function to create encoder from config"""
    if config is None:
        from ..config import get_production_config
        config = get_production_config().encoder
    
    return MultimodalEncoder(
        eeg_channels=config.eeg_channels,
        emg_channels=config.emg_channels,
        hrv_dim=config.hrv_dim,
        gsr_dim=config.gsr_dim,
        eye_dim=config.eye_tracking_dim,
        sequence_length=config.sequence_length,
        embedding_dim=config.embedding_dim,
        cnn_channels=config.cnn_channels,
        cnn_kernels=config.cnn_kernel_sizes,
        transformer_layers=config.transformer_layers,
        transformer_heads=config.transformer_heads,
        transformer_ff_dim=config.transformer_dim_feedforward,
        dropout=config.dropout
    )
