"""Cluster tree over the network's embedding space, built once during training."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Optional

import numpy as np
from sklearn.cluster import KMeans


@dataclass
class ManifoldNode:
    node_id: str
    level: int
    parent_id: Optional[str]
    centroid: np.ndarray
    children: List[str] = field(default_factory=list)
    point_indices: List[int] = field(default_factory=list)


class HierarchicalManifold:
    def __init__(self, latent_dim: int) -> None:
        self.latent_dim = latent_dim
        self.nodes: Dict[str, ManifoldNode] = {}

    def build_from_dataset(self, Z: np.ndarray, depth: int = 3, k_per_level: int = 4, random_state: int = 0) -> None:
        if Z.ndim != 2 or Z.shape[1] != self.latent_dim:
            raise ValueError(f"Expected vectors of shape (N, {self.latent_dim}), got {Z.shape}.")
        self.nodes = {"root": ManifoldNode("root", 0, None, Z.mean(0), point_indices=list(range(len(Z))))}
        for level in range(1, depth + 1):
            for parent in [n for n in self.nodes.values() if n.level == level - 1]:
                members = np.array(parent.point_indices)
                if len(members) < 40 * k_per_level:  # too few points to split meaningfully
                    continue
                assigned = KMeans(k_per_level, random_state=random_state, n_init=10).fit_predict(Z[members])
                for j in range(k_per_level):
                    ids = members[assigned == j]
                    child = f"{'' if level == 1 else parent.node_id + '.'}{j + 1}"
                    self.nodes[child] = ManifoldNode(child, level, parent.node_id, Z[ids].mean(0), point_indices=ids.tolist())
                    parent.children.append(child)
