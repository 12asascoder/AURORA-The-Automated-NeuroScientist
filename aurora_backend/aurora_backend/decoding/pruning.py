"""
Logarithmic Pruning Engine
Efficient O(log N) state search using beam search and likelihood scoring
"""

import numpy as np
from typing import List, Tuple, Optional, Dict
from dataclasses import dataclass
import heapq


@dataclass
class StateCandidate:
    """Represents a candidate cognitive state"""
    cluster_id: str
    likelihood: float
    prior: float
    posterior: float
    embedding: np.ndarray
    confidence: float = 0.0
    
    def __lt__(self, other):
        return self.posterior < other.posterior


class LogarithmicPruning:
    """
    Logarithmic complexity state search engine
    
    Uses beam search with adaptive width and likelihood-based pruning
    to efficiently identify most likely cognitive state from large cluster tree
    
    Complexity: O(log N) vs O(N) exhaustive search
    """
    
    def __init__(
        self,
        beam_width: int = 10,
        max_candidates: int = 100,
        likelihood_weight: float = 0.7,
        prior_weight: float = 0.3,
        confidence_threshold: float = 0.5,
        adaptive_beam: bool = True,
        min_beam_width: int = 3,
        max_beam_width: int = 20,
        max_search_depth: int = 10,
        early_stopping_threshold: float = 0.95
    ):
        self.beam_width = beam_width
        self.max_candidates = max_candidates
        self.likelihood_weight = likelihood_weight
        self.prior_weight = prior_weight
        self.confidence_threshold = confidence_threshold
        self.adaptive_beam = adaptive_beam
        self.min_beam_width = min_beam_width
        self.max_beam_width = max_beam_width
        self.max_search_depth = max_search_depth
        self.early_stopping_threshold = early_stopping_threshold
        
        self.search_stats = {
            'nodes_explored': 0,
            'pruned_branches': 0,
            'search_depth': 0
        }
    
    def compute_likelihood(
        self,
        embedding: np.ndarray,
        cluster_centroid: np.ndarray,
        cluster_covariance: Optional[np.ndarray] = None
    ) -> float:
        """
        Compute likelihood p(embedding | cluster)
        
        Args:
            embedding: Query embedding vector
            cluster_centroid: Cluster mean
            cluster_covariance: Optional cluster covariance (default: identity)
        
        Returns:
            Log-likelihood score
        """
        diff = embedding - cluster_centroid
        
        if cluster_covariance is not None:
            # Mahalanobis distance
            inv_cov = np.linalg.inv(cluster_covariance + np.eye(len(diff)) * 1e-6)
            distance = diff.T @ inv_cov @ diff
        else:
            # Euclidean distance
            distance = np.dot(diff, diff)
        
        # Gaussian likelihood
        log_likelihood = -0.5 * distance
        return log_likelihood
    
    def compute_posterior(
        self,
        likelihood: float,
        prior: float
    ) -> float:
        """
        Compute posterior: p(state | embedding) ∝ p(embedding | state) * p(state)
        
        Args:
            likelihood: Log p(embedding | state)
            prior: Log p(state)
        
        Returns:
            Log posterior
        """
        posterior = (self.likelihood_weight * likelihood + 
                    self.prior_weight * prior)
        return posterior
    
    def adaptive_beam_width(self, depth: int, num_candidates: int) -> int:
        """
        Adaptively adjust beam width based on search depth and candidates
        
        Args:
            depth: Current search depth
            num_candidates: Number of current candidates
        
        Returns:
            Adjusted beam width
        """
        if not self.adaptive_beam:
            return self.beam_width
        
        # Decrease beam width at deeper levels
        depth_factor = max(0.5, 1.0 - 0.1 * depth)
        
        # Increase if too few candidates
        candidate_factor = 1.0
        if num_candidates < self.min_beam_width:
            candidate_factor = 1.5
        elif num_candidates > self.max_beam_width:
            candidate_factor = 0.75
        
        width = int(self.beam_width * depth_factor * candidate_factor)
        return max(self.min_beam_width, min(width, self.max_beam_width))
    
    def beam_search(
        self,
        embedding: np.ndarray,
        cluster_tree,
        temporal_prior: Optional[np.ndarray] = None
    ) -> List[StateCandidate]:
        """
        Beam search through cluster tree
        
        Args:
            embedding: Query embedding to match
            cluster_tree: Hierarchical cluster tree
            temporal_prior: Optional temporal prior distribution
        
        Returns:
            Ranked list of state candidates
        """
        self.search_stats = {
            'nodes_explored': 0,
            'pruned_branches': 0,
            'search_depth': 0
        }
        
        # Initialize beam with root clusters
        beam = []
        for root_id in cluster_tree.root_ids:
            cluster = cluster_tree.clusters[root_id]
            if cluster.centroid is None:
                continue
            
            # Compute likelihood
            likelihood = self.compute_likelihood(embedding, cluster.centroid)
            
            # Compute prior (uniform or from temporal model)
            if temporal_prior is not None and len(temporal_prior) > int(root_id[1:]):
                prior = np.log(temporal_prior[int(root_id[1:])] + 1e-10)
            else:
                prior = -np.log(max(1, len(cluster_tree.root_ids)))
            
            posterior = self.compute_posterior(likelihood, prior)
            
            candidate = StateCandidate(
                cluster_id=root_id,
                likelihood=likelihood,
                prior=prior,
                posterior=posterior,
                embedding=cluster.centroid,
                confidence=cluster.confidence
            )
            
            heapq.heappush(beam, (-posterior, candidate))  # Max heap
            self.search_stats['nodes_explored'] += 1
        
        # Iterative deepening
        final_candidates = []
        depth = 0
        
        while beam and depth < self.max_search_depth:
            # Get current beam width
            current_beam_width = self.adaptive_beam_width(depth, len(beam))
            
            # Expand top-k nodes
            next_beam = []
            expanded = 0
            
            while beam and expanded < current_beam_width:
                _, candidate = heapq.heappop(beam)
                
                cluster = cluster_tree.clusters.get(candidate.cluster_id)
                if cluster is None:
                    continue
                
                # If leaf node, add to final candidates
                if not cluster.children_ids:
                    final_candidates.append(candidate)
                    continue
                
                # Expand children
                for child_id in cluster.children_ids:
                    child = cluster_tree.clusters.get(child_id)
                    if child is None or child.centroid is None:
                        continue
                    
                    # Compute child likelihood
                    child_likelihood = self.compute_likelihood(
                        embedding, child.centroid
                    )
                    
                    # Inherit parent prior and update
                    child_prior = candidate.prior - np.log(len(cluster.children_ids))
                    child_posterior = self.compute_posterior(child_likelihood, child_prior)
                    
                    # Pruning: skip if posterior too low
                    if child_posterior < candidate.posterior - 5.0:  # Threshold
                        self.search_stats['pruned_branches'] += 1
                        continue
                    
                    child_candidate = StateCandidate(
                        cluster_id=child_id,
                        likelihood=child_likelihood,
                        prior=child_prior,
                        posterior=child_posterior,
                        embedding=child.centroid,
                        confidence=child.confidence
                    )
                    
                    heapq.heappush(next_beam, (-child_posterior, child_candidate))
                    self.search_stats['nodes_explored'] += 1
                
                expanded += 1
            
            beam = next_beam
            depth += 1
            self.search_stats['search_depth'] = depth
            
            # Early stopping if top candidate is very confident
            if final_candidates:
                top_prob = np.exp(final_candidates[0].posterior)
                total_prob = sum(np.exp(c.posterior) for c in final_candidates)
                if total_prob > 0 and top_prob / total_prob > self.early_stopping_threshold:
                    break
        
        # Add remaining beam to final candidates
        while beam:
            _, candidate = heapq.heappop(beam)
            final_candidates.append(candidate)
        
        # Sort by posterior
        final_candidates.sort(key=lambda x: x.posterior, reverse=True)
        
        # Limit to max_candidates
        final_candidates = final_candidates[:self.max_candidates]
        
        # Normalize confidences
        if final_candidates:
            posteriors = np.array([c.posterior for c in final_candidates])
            posteriors = posteriors - np.max(posteriors)  # Numerical stability
            probs = np.exp(posteriors)
            probs = probs / np.sum(probs)
            
            for i, candidate in enumerate(final_candidates):
                candidate.confidence = float(probs[i])
        
        return final_candidates
    
    def select_top_k(
        self,
        candidates: List[StateCandidate],
        k: int = 5,
        min_confidence: Optional[float] = None
    ) -> List[StateCandidate]:
        """
        Select top-k candidates above confidence threshold
        
        Args:
            candidates: List of state candidates
            k: Number of top states to return
            min_confidence: Minimum confidence threshold
        
        Returns:
            Top-k candidates
        """
        if min_confidence is None:
            min_confidence = self.confidence_threshold
        
        # Filter by confidence
        filtered = [c for c in candidates if c.confidence >= min_confidence]
        
        # Return top-k
        return filtered[:k]
    
    def get_search_stats(self) -> Dict:
        """Get statistics from last search"""
        return self.search_stats.copy()


class PruningOracle:
    """
    Oracle for computing adaptive pruning thresholds
    Uses statistics from recent searches to optimize pruning
    """
    
    def __init__(self, history_size: int = 100):
        self.history_size = history_size
        self.search_history = []
    
    def update(self, stats: Dict, accuracy: float):
        """
        Update oracle with search results
        
        Args:
            stats: Search statistics
            accuracy: How accurate the top prediction was
        """
        self.search_history.append({
            'stats': stats,
            'accuracy': accuracy
        })
        
        if len(self.search_history) > self.history_size:
            self.search_history.pop(0)
    
    def recommend_beam_width(self) -> int:
        """Recommend beam width based on history"""
        if not self.search_history:
            return 10
        
        # If recent accuracy is high, can use smaller beam
        recent_accuracy = np.mean([h['accuracy'] for h in self.search_history[-10:]])
        
        if recent_accuracy > 0.9:
            return 5
        elif recent_accuracy > 0.7:
            return 10
        else:
            return 15


def create_pruning_engine(config=None):
    """Factory function"""
    if config is None:
        from ..config import get_production_config
        config = get_production_config().pruning
    
    return LogarithmicPruning(
        beam_width=config.beam_width,
        max_candidates=config.max_candidates,
        likelihood_weight=config.likelihood_weight,
        prior_weight=config.prior_weight,
        confidence_threshold=config.confidence_threshold,
        adaptive_beam=config.adaptive_beam,
        min_beam_width=config.min_beam_width,
        max_beam_width=config.max_beam_width,
        max_search_depth=config.max_search_depth,
        early_stopping_threshold=config.early_stopping_threshold
    )
