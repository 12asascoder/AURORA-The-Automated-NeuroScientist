"""
Temporal Coherence Module
HMM-style transition modeling with Kalman smoothing
Enforces temporal consistency: p(s_t | s_{t-1}) ∝ exp(-α · dist(s_t, s_{t-1}))
"""

import numpy as np
from typing import Optional, Tuple, List
from collections import deque
import scipy.stats as stats


class TemporalCoherence:
    """
    Temporal coherence model for cognitive state transitions
    
    Features:
    - HMM-style transition prior
    - Kalman-style smoothing
    - Online transition matrix learning
    - Entropy monitoring
    - Anti-state-jumping penalty
    """
    
    def __init__(
        self,
        num_states: int,
        alpha: float = 2.0,
        beta: float = 0.5,
        transition_window: int = 10,
        process_noise: float = 0.01,
        measurement_noise: float = 0.1,
        learning_rate: float = 0.01,
        decay: float = 0.99,
        max_jump_distance: float = 3.0,
        entropy_threshold: float = 2.0
    ):
        self.num_states = num_states
        self.alpha = alpha  # distance penalty
        self.beta = beta    # entropy penalty
        self.transition_window = transition_window
        self.process_noise = process_noise
        self.measurement_noise = measurement_noise
        self.learning_rate = learning_rate
        self.decay = decay
        self.max_jump_distance = max_jump_distance
        self.entropy_threshold = entropy_threshold
        
        # Transition matrix (learned online)
        self.transition_matrix = np.ones((num_states, num_states)) / num_states
        
        # State history
        self.state_history: deque = deque(maxlen=transition_window)
        self.embedding_history: deque = deque(maxlen=transition_window)
        
        # Kalman filter state
        self.kalman_state: Optional[np.ndarray] = None
        self.kalman_covariance: Optional[np.ndarray] = None
    
    def compute_transition_prior(
        self,
        current_state_id: int,
        previous_state_id: int,
        current_embedding: np.ndarray,
        previous_embedding: np.ndarray
    ) -> float:
        """
        Compute transition probability: p(s_t | s_{t-1})
        
        Args:
            current_state_id: Current state cluster ID (integer)
            previous_state_id: Previous state cluster ID
            current_embedding: Current embedding vector
            previous_embedding: Previous embedding vector
        
        Returns:
            Transition log-probability
        """
        # Distance penalty
        dist = np.linalg.norm(current_embedding - previous_embedding)
        distance_term = -self.alpha * dist
        
        # Transition matrix term
        if (previous_state_id < self.num_states and 
            current_state_id < self.num_states):
            trans_prob = self.transition_matrix[previous_state_id, current_state_id]
            trans_term = np.log(trans_prob + 1e-10)
        else:
            trans_term = 0.0
        
        # Anti-jump penalty
        if dist > self.max_jump_distance:
            jump_penalty = -self.beta * (dist - self.max_jump_distance)
        else:
            jump_penalty = 0.0
        
        log_prob = distance_term + trans_term + jump_penalty
        return log_prob
    
    def update_transition_matrix(self, from_state: int, to_state: int):
        """
        Online update of transition matrix
        
        Args:
            from_state: Previous state ID
            to_state: Current state ID
        """
        if from_state >= self.num_states or to_state >= self.num_states:
            return
        
        # Exponential moving average update
        self.transition_matrix[from_state, :] *= self.decay
        self.transition_matrix[from_state, to_state] += self.learning_rate
        
        # Normalize
        row_sum = self.transition_matrix[from_state, :].sum()
        if row_sum > 0:
            self.transition_matrix[from_state, :] /= row_sum
    
    def kalman_predict(self, embedding: np.ndarray) -> np.ndarray:
        """
        Kalman filter prediction step
        
        Args:
            embedding: Current raw embedding
        
        Returns:
            Smoothed embedding
        """
        embed_dim = len(embedding)
        
        # Initialize if first call
        if self.kalman_state is None:
            self.kalman_state = embedding.copy()
            self.kalman_covariance = np.eye(embed_dim) * self.measurement_noise
            return embedding
        
        # Predict
        predicted_state = self.kalman_state  # Assume constant velocity model
        predicted_cov = self.kalman_covariance + np.eye(embed_dim) * self.process_noise
        
        # Update
        innovation = embedding - predicted_state
        innovation_cov = predicted_cov + np.eye(embed_dim) * self.measurement_noise
        kalman_gain = predicted_cov @ np.linalg.inv(innovation_cov)
        
        self.kalman_state = predicted_state + kalman_gain @ innovation
        self.kalman_covariance = (np.eye(embed_dim) - kalman_gain) @ predicted_cov
        
        return self.kalman_state.copy()
    
    def compute_entropy(self, state_probabilities: np.ndarray) -> float:
        """
        Compute entropy of state distribution
        
        Args:
            state_probabilities: Distribution over states
        
        Returns:
            Entropy in nats
        """
        probs = state_probabilities + 1e-10
        probs = probs / probs.sum()
        entropy = -np.sum(probs * np.log(probs))
        return entropy
    
    def smooth_transition(
        self,
        current_embedding: np.ndarray,
        current_state_id: int,
        candidate_probs: np.ndarray
    ) -> Tuple[np.ndarray, bool]:
        """
        Apply temporal smoothing to state predictions
        
        Args:
            current_embedding: Raw embedding from encoder
            current_state_id: Most likely current state
            candidate_probs: Distribution over candidate states
        
        Returns:
            Smoothed probabilities, anomaly_flag
        """
        # Kalman smoothing of embedding
        smoothed_embedding = self.kalman_predict(current_embedding)
        
        # Check if we have history
        if len(self.state_history) > 0:
            prev_state_id = self.state_history[-1]
            prev_embedding = self.embedding_history[-1]
            
            # Compute temporal prior
            temporal_prior = np.zeros(len(candidate_probs))
            for i, prob in enumerate(candidate_probs):
                if prob > 0:
                    log_prior = self.compute_transition_prior(
                        i, prev_state_id, smoothed_embedding, prev_embedding
                    )
                    temporal_prior[i] = np.exp(log_prior)
            
            # Normalize
            if temporal_prior.sum() > 0:
                temporal_prior /= temporal_prior.sum()
            
            # Combine with observation likelihood
            smoothed_probs = candidate_probs * (0.7) + temporal_prior * (0.3)
            smoothed_probs /= smoothed_probs.sum()
            
            # Update transition matrix
            self.update_transition_matrix(prev_state_id, current_state_id)
        else:
            smoothed_probs = candidate_probs
        
        # Check for anomalies
        entropy = self.compute_entropy(smoothed_probs)
        anomaly_flag = entropy > self.entropy_threshold
        
        # Update history
        self.state_history.append(current_state_id)
        self.embedding_history.append(smoothed_embedding)
        
        return smoothed_probs, anomaly_flag
    
    def reset(self):
        """Reset temporal state"""
        self.state_history.clear()
        self.embedding_history.clear()
        self.kalman_state = None
        self.kalman_covariance = None


class TransitionModel:
    """
    Learnable transition dynamics model
    Optional: can be trained to predict next state from history
    """
    
    def __init__(self, embedding_dim: int, hidden_dim: int = 256):
        self.embedding_dim = embedding_dim
        self.hidden_dim = hidden_dim
        
        # Simple linear predictor (can be replaced with LSTM/GRU)
        self.W1 = np.random.randn(embedding_dim, hidden_dim) * 0.01
        self.W2 = np.random.randn(hidden_dim, embedding_dim) * 0.01
        self.b1 = np.zeros(hidden_dim)
        self.b2 = np.zeros(embedding_dim)
    
    def predict(self, embedding_history: List[np.ndarray]) -> np.ndarray:
        """
        Predict next embedding from history
        
        Args:
            embedding_history: List of previous embeddings
        
        Returns:
            Predicted next embedding
        """
        if not embedding_history:
            return np.zeros(self.embedding_dim)
        
        # Simple average + linear transform
        avg = np.mean(embedding_history[-5:], axis=0)
        
        hidden = np.tanh(avg @ self.W1 + self.b1)
        predicted = hidden @ self.W2 + self.b2
        
        return predicted
    
    def update(self, history: List[np.ndarray], target: np.ndarray, lr: float = 0.001):
        """Online gradient descent update"""
        if not history:
            return
        
        # Forward
        avg = np.mean(history[-5:], axis=0)
        hidden = np.tanh(avg @ self.W1 + self.b1)
        predicted = hidden @ self.W2 + self.b2
        
        # Loss
        error = predicted - target
        
        # Backward
        dW2 = np.outer(hidden, error)
        db2 = error
        
        d_hidden = error @ self.W2.T
        d_hidden = d_hidden * (1 - hidden ** 2)  # tanh derivative
        
        dW1 = np.outer(avg, d_hidden)
        db1 = d_hidden
        
        # Update
        self.W1 -= lr * dW1
        self.W2 -= lr * dW2
        self.b1 -= lr * db1
        self.b2 -= lr * db2


def create_temporal_coherence(config=None, num_states: int = 100):
    """Factory function"""
    if config is None:
        from ..config import get_production_config
        config = get_production_config().temporal
    
    return TemporalCoherence(
        num_states=num_states,
        alpha=config.alpha,
        beta=config.beta,
        transition_window=config.transition_window,
        process_noise=config.process_noise,
        measurement_noise=config.measurement_noise,
        learning_rate=config.transition_learning_rate,
        decay=config.transition_decay,
        max_jump_distance=config.max_jump_distance,
        entropy_threshold=config.entropy_threshold
    )
