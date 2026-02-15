"""
Hierarchical Manifold Engine
Dynamic cluster tree structure with HDBSCAN, recursive subclustering,
FAISS similarity search, and cluster lifecycle management
"""

import numpy as np
from typing import Dict, List, Optional, Tuple, Set
from dataclasses import dataclass, field
import hdbscan
import faiss
from collections import deque
import time


@dataclass
class Cluster:
    """Represents a single cluster in the hierarchy"""
    
    id: str
    parent_id: Optional[str] = None
    children_ids: List[str] = field(default_factory=list)
    depth: int = 0
    
    # Points
    point_indices: List[int] = field(default_factory=list)
    centroid: Optional[np.ndarray] = None
    
    # Statistics
    stability: float = 0.0
    confidence: float = 0.0
    birth_time: float = field(default_factory=time.time)
    last_update: float = field(default_factory=time.time)
    
    # Metadata
    is_outlier: bool = False
    annotation: str = ""
    
    def __post_init__(self):
        if self.centroid is not None:
            self.centroid = np.asarray(self.centroid)
    
    @property
    def size(self) -> int:
        return len(self.point_indices)
    
    @property
    def age(self) -> float:
        return time.time() - self.birth_time
    
    def update_centroid(self, embeddings: np.ndarray):
        """Recompute centroid from current points"""
        if len(self.point_indices) > 0:
            points = embeddings[self.point_indices]
            self.centroid = np.mean(points, axis=0)
            self.last_update = time.time()
    
    def add_points(self, indices: List[int]):
        """Add new points to cluster"""
        self.point_indices.extend(indices)
        self.last_update = time.time()
    
    def remove_points(self, indices: Set[int]):
        """Remove points from cluster"""
        self.point_indices = [idx for idx in self.point_indices if idx not in indices]
        self.last_update = time.time()


class ClusterTree:
    """Hierarchical cluster tree with dynamic updates"""
    
    def __init__(self, max_depth: int = 5):
        self.clusters: Dict[str, Cluster] = {}
        self.root_ids: List[str] = []
        self.max_depth = max_depth
        self._next_id = 0
    
    def _generate_id(self) -> str:
        """Generate unique cluster ID"""
        cluster_id = f"C{self._next_id:04d}"
        self._next_id += 1
        return cluster_id
    
    def add_cluster(
        self,
        parent_id: Optional[str] = None,
        point_indices: List[int] = None,
        centroid: Optional[np.ndarray] = None,
        stability: float = 0.0
    ) -> str:
        """Add a new cluster to the tree"""
        cluster_id = self._generate_id()
        depth = 0 if parent_id is None else self.clusters[parent_id].depth + 1
        
        cluster = Cluster(
            id=cluster_id,
            parent_id=parent_id,
            depth=depth,
            point_indices=point_indices or [],
            centroid=centroid,
            stability=stability
        )
        
        self.clusters[cluster_id] = cluster
        
        if parent_id is None:
            self.root_ids.append(cluster_id)
        else:
            self.clusters[parent_id].children_ids.append(cluster_id)
        
        return cluster_id
    
    def remove_cluster(self, cluster_id: str, reassign_children: bool = True):
        """Remove a cluster (death event)"""
        if cluster_id not in self.clusters:
            return
        
        cluster = self.clusters[cluster_id]
        
        # Handle children
        if reassign_children and cluster.parent_id:
            parent = self.clusters[cluster.parent_id]
            parent.children_ids.remove(cluster_id)
            parent.children_ids.extend(cluster.children_ids)
            
            for child_id in cluster.children_ids:
                self.clusters[child_id].parent_id = cluster.parent_id
        
        # Remove from parent's children
        if cluster.parent_id:
            self.clusters[cluster.parent_id].children_ids.remove(cluster_id)
        else:
            self.root_ids.remove(cluster_id)
        
        del self.clusters[cluster_id]
    
    def get_leaves(self) -> List[str]:
        """Get all leaf clusters"""
        return [cid for cid, c in self.clusters.items() if not c.children_ids]
    
    def get_path_to_root(self, cluster_id: str) -> List[str]:
        """Get path from cluster to root"""
        path = []
        current_id = cluster_id
        
        while current_id is not None:
            path.append(current_id)
            current_id = self.clusters[current_id].parent_id
        
        return path
    
    def serialize(self) -> Dict:
        """Serialize tree for storage/transmission"""
        return {
            'clusters': {
                cid: {
                    'id': c.id,
                    'parent_id': c.parent_id,
                    'children_ids': c.children_ids,
                    'depth': c.depth,
                    'size': c.size,
                    'centroid': c.centroid.tolist() if c.centroid is not None else None,
                    'stability': c.stability,
                    'confidence': c.confidence,
                    'annotation': c.annotation
                }
                for cid, c in self.clusters.items()
            },
            'root_ids': self.root_ids,
            'max_depth': self.max_depth
        }


class HierarchicalManifold:
    """
    Main hierarchical manifold engine
    
    Features:
    - HDBSCAN-based clustering
    - Recursive subclustering
    - FAISS similarity search
    - Cluster birth/death/merge/split
    - Outlier detection
    """
    
    def __init__(
        self,
        embedding_dim: int,
        min_cluster_size: int = 15,
        min_samples: int = 5,
        cluster_selection_epsilon: float = 0.1,
        max_depth: int = 5,
        min_stability: float = 0.5,
        merge_threshold: float = 0.3,
        split_threshold: float = 0.7,
        birth_min_points: int = 20,
        death_max_points: int = 5,
        outlier_percentile: float = 95.0
    ):
        self.embedding_dim = embedding_dim
        self.min_cluster_size = min_cluster_size
        self.min_samples = min_samples
        self.cluster_selection_epsilon = cluster_selection_epsilon
        self.max_depth = max_depth
        self.min_stability = min_stability
        self.merge_threshold = merge_threshold
        self.split_threshold = split_threshold
        self.birth_min_points = birth_min_points
        self.death_max_points = death_max_points
        self.outlier_percentile = outlier_percentile
        
        # State
        self.embeddings: np.ndarray = np.zeros((0, embedding_dim), dtype=np.float32)
        self.tree = ClusterTree(max_depth=max_depth)
        
        # FAISS index for similarity search
        self.index = faiss.IndexFlatL2(embedding_dim)
        
        # Clustering cache
        self._clusterer = None
    
    def add_embeddings(self, new_embeddings: np.ndarray) -> List[int]:
        """
        Add new embeddings to the manifold
        
        Args:
            new_embeddings: (N, D) array of embeddings
        
        Returns:
            List of indices for the new embeddings
        """
        if len(new_embeddings.shape) == 1:
            new_embeddings = new_embeddings.reshape(1, -1)
        
        start_idx = len(self.embeddings)
        self.embeddings = np.vstack([self.embeddings, new_embeddings.astype(np.float32)])
        
        # Add to FAISS index
        self.index.add(new_embeddings.astype(np.float32))
        
        indices = list(range(start_idx, len(self.embeddings)))
        return indices
    
    def cluster_embeddings(
        self,
        indices: Optional[List[int]] = None,
        parent_cluster_id: Optional[str] = None
    ) -> Dict[int, str]:
        """
        Cluster a subset of embeddings using HDBSCAN
        
        Args:
            indices: Subset of embedding indices to cluster (None = all)
            parent_cluster_id: Parent cluster ID for hierarchical clustering
        
        Returns:
            Mapping from embedding index to cluster ID
        """
        if indices is None:
            indices = list(range(len(self.embeddings)))
        
        if len(indices) < self.min_cluster_size:
            return {}
        
        # Get embeddings subset
        X = self.embeddings[indices]
        
        # Run HDBSCAN
        clusterer = hdbscan.HDBSCAN(
            min_cluster_size=self.min_cluster_size,
            min_samples=self.min_samples,
            cluster_selection_epsilon=self.cluster_selection_epsilon,
            metric='euclidean'
        )
        
        labels = clusterer.fit_predict(X)
        
        # Create clusters
        assignment = {}
        unique_labels = np.unique(labels)
        
        for label in unique_labels:
            if label == -1:  # Outliers
                continue
            
            mask = labels == label
            cluster_indices = [indices[i] for i, m in enumerate(mask) if m]
            
            # Compute centroid and stability
            centroid = X[mask].mean(axis=0)
            stability = float(clusterer.cluster_persistence_[label]) if hasattr(clusterer, 'cluster_persistence_') else 0.5
            
            # Only create cluster if stable enough
            if stability >= self.min_stability:
                depth = 0 if parent_cluster_id is None else self.tree.clusters[parent_cluster_id].depth + 1
                
                if depth < self.max_depth:
                    cluster_id = self.tree.add_cluster(
                        parent_id=parent_cluster_id,
                        point_indices=cluster_indices,
                        centroid=centroid,
                        stability=stability
                    )
                    
                    for idx in cluster_indices:
                        assignment[idx] = cluster_id
        
        # Mark outliers
        outlier_indices = [indices[i] for i, label in enumerate(labels) if label == -1]
        if outlier_indices and parent_cluster_id:
            outlier_id = self.tree.add_cluster(
                parent_id=parent_cluster_id,
                point_indices=outlier_indices,
                centroid=X[labels == -1].mean(axis=0) if np.any(labels == -1) else None
            )
            self.tree.clusters[outlier_id].is_outlier = True
        
        return assignment
    
    def recursive_cluster(self, cluster_id: str):
        """Recursively subcluster a cluster"""
        cluster = self.tree.clusters[cluster_id]
        
        if cluster.depth >= self.max_depth - 1:
            return
        
        if len(cluster.point_indices) < self.min_cluster_size * 2:
            return
        
        # Subcluster
        self.cluster_embeddings(cluster.point_indices, parent_cluster_id=cluster_id)
    
    def find_nearest_cluster(self, embedding: np.ndarray, k: int = 1) -> List[Tuple[str, float]]:
        """
        Find nearest clusters to an embedding
        
        Args:
            embedding: (D,) embedding vector
            k: Number of nearest clusters
        
        Returns:
            List of (cluster_id, distance) tuples
        """
        if embedding.ndim == 1:
            embedding = embedding.reshape(1, -1)
        
        # Search FAISS
        distances, indices = self.index.search(embedding.astype(np.float32), k)
        
        # Map to clusters
        results = []
        for dist, idx in zip(distances[0], indices[0]):
            # Find which cluster this point belongs to
            for cluster_id, cluster in self.tree.clusters.items():
                if idx in cluster.point_indices:
                    results.append((cluster_id, float(dist)))
                    break
        
        return results[:k]
    
    def check_birth_death(self):
        """Check for cluster birth and death events"""
        to_remove = []
        
        for cluster_id, cluster in self.tree.clusters.items():
            # Death: too few points
            if cluster.size < self.death_max_points and cluster.size > 0:
                to_remove.append(cluster_id)
            
            # Birth: enough points for subclustering
            elif cluster.size >= self.birth_min_points and not cluster.children_ids:
                if cluster.depth < self.max_depth - 1:
                    self.recursive_cluster(cluster_id)
        
        # Remove dead clusters
        for cluster_id in to_remove:
            self.tree.remove_cluster(cluster_id)
    
    def check_merge_split(self):
        """Check for cluster merge and split opportunities"""
        # Merge: check sibling clusters for similarity
        for cluster_id in list(self.tree.clusters.keys()):
            cluster = self.tree.clusters.get(cluster_id)
            if cluster is None or cluster.parent_id is None:
                continue
            
            parent = self.tree.clusters[cluster.parent_id]
            
            for sibling_id in parent.children_ids:
                if sibling_id == cluster_id:
                    continue
                
                sibling = self.tree.clusters.get(sibling_id)
                if sibling is None or cluster.centroid is None or sibling.centroid is None:
                    continue
                
                # Compute distance between centroids
                dist = np.linalg.norm(cluster.centroid - sibling.centroid)
                
                # Merge if close enough
                if dist < self.merge_threshold:
                    # Merge sibling into cluster
                    cluster.add_points(sibling.point_indices)
                    cluster.update_centroid(self.embeddings)
                    self.tree.remove_cluster(sibling_id, reassign_children=True)
        
        # Split: re-cluster if internal variance too high
        for cluster_id in list(self.tree.clusters.keys()):
            cluster = self.tree.clusters.get(cluster_id)
            if cluster is None or len(cluster.point_indices) < self.min_cluster_size * 2:
                continue
            
            # Compute internal variance
            if cluster.centroid is not None:
                points = self.embeddings[cluster.point_indices]
                variance = np.mean(np.var(points, axis=0))
                
                # Split if variance too high
                if variance > self.split_threshold:
                    self.recursive_cluster(cluster_id)
    
    def update(self, new_embeddings: np.ndarray):
        """
        Full update cycle: add embeddings, cluster, check lifecycle
        
        Args:
            new_embeddings: (N, D) array of new embeddings
        """
        # Add embeddings
        indices = self.add_embeddings(new_embeddings)
        
        # Initial clustering if tree is empty
        if len(self.tree.clusters) == 0:
            self.cluster_embeddings()
        else:
            # Assign new points to nearest clusters
            for idx in indices:
                nearest = self.find_nearest_cluster(self.embeddings[idx], k=1)
                if nearest:
                    cluster_id, _ = nearest[0]
                    self.tree.clusters[cluster_id].add_points([idx])
        
        # Update centroids
        for cluster in self.tree.clusters.values():
            cluster.update_centroid(self.embeddings)
        
        # Lifecycle checks
        self.check_birth_death()
        self.check_merge_split()
    
    def get_state(self) -> Dict:
        """Get current manifold state"""
        return {
            'num_embeddings': len(self.embeddings),
            'num_clusters': len(self.tree.clusters),
            'tree': self.tree.serialize()
        }


def create_manifold(config=None):
    """Factory function to create manifold from config"""
    if config is None:
        from ..config import get_production_config
        config = get_production_config()
        manifold_cfg = config.manifold
        embed_dim = config.encoder.embedding_dim
    else:
        manifold_cfg = config
        embed_dim = 128  # default
    
    return HierarchicalManifold(
        embedding_dim=embed_dim,
        min_cluster_size=manifold_cfg.min_cluster_size,
        min_samples=manifold_cfg.min_samples,
        cluster_selection_epsilon=manifold_cfg.cluster_selection_epsilon,
        max_depth=manifold_cfg.max_depth,
        min_stability=manifold_cfg.min_cluster_stability,
        merge_threshold=manifold_cfg.merge_threshold,
        split_threshold=manifold_cfg.split_threshold,
        birth_min_points=manifold_cfg.birth_min_points,
        death_max_points=manifold_cfg.death_max_points,
        outlier_percentile=manifold_cfg.outlier_percentile
    )
