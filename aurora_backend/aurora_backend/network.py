"""AuroraNet: a compact EEG network (EEGNet family) trained from scratch for this project."""
from __future__ import annotations

import torch
from torch import nn
import torch.nn.functional as F


class AuroraNet(nn.Module):
    def __init__(self, channels: int = 64, maps: int = 48, features: int = 48, dim: int = 32, classes: int = 4, drop: float = 0.4):
        super().__init__()
        self.spatial = nn.Conv1d(channels, maps, 1, bias=False)
        self.temporal = nn.Conv1d(maps, maps, 65, padding=32, groups=maps, bias=False)
        self.bn1 = nn.BatchNorm1d(maps)
        self.depth = nn.Conv1d(maps, maps, 17, padding=8, groups=maps, bias=False)
        self.point = nn.Conv1d(maps, features, 1, bias=False)
        self.bn2 = nn.BatchNorm1d(features)
        self.bn3 = nn.BatchNorm1d(maps)
        self.embed = nn.Linear(features * 15 + maps, dim)
        self.head = nn.Linear(dim, classes)
        self.drop = nn.Dropout(drop)

    def embedding(self, x: torch.Tensor) -> torch.Tensor:
        h = self.bn1(self.temporal(self.spatial(x)))
        power = self.bn3(torch.log((h ** 2).mean(-1) + 1e-6))
        h = self.drop(F.avg_pool1d(F.elu(h), 4))
        h = self.drop(F.avg_pool1d(F.elu(self.bn2(self.point(self.depth(h)))), 8))
        return torch.tanh(self.embed(torch.cat([h.flatten(1), self.drop(power)], 1)))

    def forward(self, x: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        z = self.embedding(x)
        return z, self.head(self.drop(z) if self.training else z)
