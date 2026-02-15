"""
Scientific RAG (Retrieval-Augmented Generation) System
Grounds cognitive clusters in neuroscience literature
Sources: PubMed, arXiv
"""

import numpy as np
from typing import List, Dict, Optional, Tuple
from dataclasses import dataclass
from sentence_transformers import SentenceTransformer
import faiss
from rank_bm25 import BM25Okapi
import requests
from Bio import Entrez
import arxiv
import time
from pathlib import Path
import json
import pickle


@dataclass
class ScientificPaper:
    """Represents a scientific paper"""
    title: str
    authors: List[str]
    abstract: str
    journal: Optional[str] = None
    year: Optional[int] = None
    doi: Optional[str] = None
    pmid: Optional[str] = None
    arxiv_id: Optional[str] = None
    keywords: List[str] = None
    relevance_score: float = 0.0
    
    def to_dict(self) -> Dict:
        return {
            'title': self.title,
            'authors': self.authors,
            'abstract': self.abstract,
            'journal': self.journal,
            'year': self.year,
            'doi': self.doi,
            'pmid': self.pmid,
            'arxiv_id': self.arxiv_id,
            'keywords': self.keywords or [],
            'relevance_score': self.relevance_score
        }
    
    def format_citation(self, style: str = 'apa') -> str:
        """Format citation in APA style"""
        authors_str = ', '.join(self.authors[:3])
        if len(self.authors) > 3:
            authors_str += ', et al.'
        
        year_str = f"({self.year})" if self.year else "(n.d.)"
        journal_str = f"{self.journal}." if self.journal else ""
        
        citation = f"{authors_str}. {year_str}. {self.title}. {journal_str}"
        
        if self.doi:
            citation += f" https://doi.org/{self.doi}"
        elif self.pmid:
            citation += f" PMID: {self.pmid}"
        elif self.arxiv_id:
            citation += f" arXiv:{self.arxiv_id}"
        
        return citation


class PubMedClient:
    """Client for fetching papers from PubMed"""
    
    def __init__(self, email: str = "aurora@example.com", cache_dir: str = "./data/pubmed_cache"):
        Entrez.email = email
        self.cache_dir = Path(cache_dir)
        self.cache_dir.mkdir(parents=True, exist_ok=True)
    
    def search(self, query: str, max_results: int = 100) -> List[str]:
        """Search PubMed and return PMIDs"""
        cache_key = f"search_{hash(query)}_{max_results}.json"
        cache_file = self.cache_dir / cache_key
        
        if cache_file.exists():
            with open(cache_file, 'r') as f:
                return json.load(f)
        
        try:
            handle = Entrez.esearch(db="pubmed", term=query, retmax=max_results)
            record = Entrez.read(handle)
            handle.close()
            pmids = record["IdList"]
            
            with open(cache_file, 'w') as f:
                json.dump(pmids, f)
            
            time.sleep(0.34)  # Rate limit: 3 requests/second
            return pmids
        except Exception as e:
            print(f"PubMed search error: {e}")
            return []
    
    def fetch_details(self, pmids: List[str]) -> List[ScientificPaper]:
        """Fetch full details for PMIDs"""
        papers = []
        
        # Batch fetch
        batch_size = 100
        for i in range(0, len(pmids), batch_size):
            batch_pmids = pmids[i:i+batch_size]
            
            cache_key = f"details_{hash(''.join(batch_pmids))}.pkl"
            cache_file = self.cache_dir / cache_key
            
            if cache_file.exists():
                with open(cache_file, 'rb') as f:
                    papers.extend(pickle.load(f))
                continue
            
            try:
                ids = ','.join(batch_pmids)
                handle = Entrez.efetch(db="pubmed", id=ids, rettype="medline", retmode="xml")
                records = Entrez.read(handle)
                handle.close()
                
                batch_papers = []
                for record in records['PubmedArticle']:
                    article = record['MedlineCitation']['Article']
                    
                    # Extract authors
                    authors = []
                    if 'AuthorList' in article:
                        for author in article['AuthorList'][:10]:
                            if 'LastName' in author and 'Initials' in author:
                                authors.append(f"{author['LastName']} {author['Initials']}")
                    
                    # Extract year
                    year = None
                    if 'Journal' in article and 'JournalIssue' in article['Journal']:
                        pub_date = article['Journal']['JournalIssue'].get('PubDate', {})
                        year = pub_date.get('Year')
                        if year:
                            year = int(year)
                    
                    paper = ScientificPaper(
                        title=article.get('ArticleTitle', ''),
                        authors=authors,
                        abstract=article.get('Abstract', {}).get('AbstractText', [''])[0] if 'Abstract' in article else '',
                        journal=article.get('Journal', {}).get('Title', ''),
                        year=year,
                        pmid=record['MedlineCitation']['PMID']
                    )
                    batch_papers.append(paper)
                
                with open(cache_file, 'wb') as f:
                    pickle.dump(batch_papers, f)
                
                papers.extend(batch_papers)
                time.sleep(0.34)
                
            except Exception as e:
                print(f"PubMed fetch error: {e}")
        
        return papers


class ArXivClient:
    """Client for fetching papers from arXiv"""
    
    def __init__(self, cache_dir: str = "./data/arxiv_cache"):
        self.cache_dir = Path(cache_dir)
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.client = arxiv.Client()
    
    def search(self, query: str, category: str = "q-bio.NC", max_results: int = 100) -> List[ScientificPaper]:
        """Search arXiv for papers"""
        cache_key = f"arxiv_{hash(query)}_{category}_{max_results}.pkl"
        cache_file = self.cache_dir / cache_key
        
        if cache_file.exists():
            with open(cache_file, 'rb') as f:
                return pickle.load(f)
        
        try:
            search = arxiv.Search(
                query=f"{query} AND cat:{category}",
                max_results=max_results,
                sort_by=arxiv.SortCriterion.Relevance
            )
            
            papers = []
            for result in self.client.results(search):
                paper = ScientificPaper(
                    title=result.title,
                    authors=[author.name for author in result.authors],
                    abstract=result.summary,
                    year=result.published.year if result.published else None,
                    arxiv_id=result.entry_id.split('/')[-1],
                    doi=result.doi
                )
                papers.append(paper)
            
            with open(cache_file, 'wb') as f:
                pickle.dump(papers, f)
            
            return papers
            
        except Exception as e:
            print(f"arXiv search error: {e}")
            return []


class ScientificRAG:
    """
    Complete Scientific RAG system
    
    Features:
    - PubMed + arXiv integration
    - Sentence-transformer embeddings
    - FAISS vector search
    - BM25 keyword search
    - Hybrid retrieval + reranking
    - Hypothesis generation
    - Citation formatting
    """
    
    def __init__(
        self,
        model_name: str = "all-MiniLM-L6-v2",
        index_path: str = "./data/rag_index",
        pubmed_cache: str = "./data/pubmed_cache",
        arxiv_cache: str = "./data/arxiv_cache",
        top_k: int = 10,
        rerank_top_k: int = 5
    ):
        self.model_name = model_name
        self.index_path = Path(index_path)
        self.index_path.mkdir(parents=True, exist_ok=True)
        self.top_k = top_k
        self.rerank_top_k = rerank_top_k
        
        # Initialize embedding model
        self.encoder = SentenceTransformer(model_name)
        self.embedding_dim = self.encoder.get_sentence_embedding_dimension()
        
        # Initialize FAISS index
        self.index = faiss.IndexFlatIP(self.embedding_dim)  # Inner product (cosine sim)
        
        # Paper storage
        self.papers: List[ScientificPaper] = []
        self.paper_embeddings: Optional[np.ndarray] = None
        
        # BM25 index
        self.bm25: Optional[BM25Okapi] = None
        
        # Clients
        self.pubmed = PubMedClient(cache_dir=pubmed_cache)
        self.arxiv_client = ArXivClient(cache_dir=arxiv_cache)
    
    def index_papers(self, papers: List[ScientificPaper]):
        """Add papers to the index"""
        if not papers:
            return
        
        # Generate embeddings
        texts = [f"{p.title} {p.abstract}" for p in papers]
        embeddings = self.encoder.encode(texts, normalize_embeddings=True)
        
        # Add to FAISS
        self.index.add(embeddings.astype(np.float32))
        
        # Store papers
        self.papers.extend(papers)
        
        if self.paper_embeddings is None:
            self.paper_embeddings = embeddings
        else:
            self.paper_embeddings = np.vstack([self.paper_embeddings, embeddings])
        
        # Rebuild BM25
        tokenized_texts = [text.lower().split() for text in texts]
        all_texts = [f"{p.title} {p.abstract}".lower().split() for p in self.papers]
        self.bm25 = BM25Okapi(all_texts)
    
    def fetch_and_index_pubmed(self, query: str, max_results: int = 100):
        """Fetch papers from PubMed and index them"""
        pmids = self.pubmed.search(query, max_results)
        papers = self.pubmed.fetch_details(pmids)
        self.index_papers(papers)
        return papers
    
    def fetch_and_index_arxiv(self, query: str, category: str = "q-bio.NC", max_results: int = 100):
        """Fetch papers from arXiv and index them"""
        papers = self.arxiv_client.search(query, category, max_results)
        self.index_papers(papers)
        return papers
    
    def retrieve(self, query: str, top_k: Optional[int] = None) -> List[Tuple[ScientificPaper, float]]:
        """
        Hybrid retrieval: semantic (FAISS) + keyword (BM25)
        
        Args:
            query: Search query
            top_k: Number of results
        
        Returns:
            List of (paper, score) tuples
        """
        if top_k is None:
            top_k = self.top_k
        
        if len(self.papers) == 0:
            return []
        
        # Semantic search with FAISS
        query_embedding = self.encoder.encode([query], normalize_embeddings=True)
        distances, indices = self.index.search(query_embedding.astype(np.float32), min(top_k * 2, len(self.papers)))
        
        semantic_results = {}
        for dist, idx in zip(distances[0], indices[0]):
            if idx < len(self.papers):
                semantic_results[idx] = float(dist)
        
        # Keyword search with BM25
        query_tokens = query.lower().split()
        bm25_scores = self.bm25.get_scores(query_tokens)
        
        # Combine scores
        combined_scores = {}
        for idx in range(len(self.papers)):
            semantic_score = semantic_results.get(idx, 0.0)
            bm25_score = bm25_scores[idx] / (bm25_scores.max() + 1e-10)  # Normalize
            
            combined_scores[idx] = 0.7 * semantic_score + 0.3 * bm25_score
        
        # Sort and return top-k
        sorted_indices = sorted(combined_scores.items(), key=lambda x: x[1], reverse=True)[:top_k]
        
        results = []
        for idx, score in sorted_indices:
            paper = self.papers[idx]
            paper.relevance_score = score
            results.append((paper, score))
        
        return results
    
    def annotate_cluster(
        self,
        cluster_description: str,
        cluster_keywords: List[str]
    ) -> Dict:
        """
        Generate scientific annotation for a cluster
        
        Args:
            cluster_description: Natural language description
            cluster_keywords: Extracted keywords
        
        Returns:
            Annotation dict with papers, hypotheses, contradictions
        """
        # Build query
        query = f"{cluster_description} {' '.join(cluster_keywords)}"
        
        # Retrieve papers
        papers = self.retrieve(query, top_k=self.rerank_top_k)
        
        # Extract key findings
        findings = []
        for paper, score in papers:
            findings.append({
                'paper': paper.to_dict(),
                'citation': paper.format_citation(),
                'relevance': score
            })
        
        # Generate hypothesis (simple version - can use LLM)
        hypothesis = f"This cognitive state may relate to {cluster_keywords[0] if cluster_keywords else 'unknown process'} " \
                    f"based on {len(papers)} relevant studies."
        
        return {
            'query': query,
            'num_papers': len(papers),
            'papers': findings,
            'hypothesis': hypothesis,
            'keywords': cluster_keywords
        }
    
    def save_index(self):
        """Save FAISS index and papers"""
        faiss.write_index(self.index, str(self.index_path / "faiss.index"))
        
        with open(self.index_path / "papers.pkl", 'wb') as f:
            pickle.dump(self.papers, f)
        
        if self.paper_embeddings is not None:
            np.save(self.index_path / "embeddings.npy", self.paper_embeddings)
    
    def load_index(self):
        """Load FAISS index and papers"""
        index_file = self.index_path / "faiss.index"
        papers_file = self.index_path / "papers.pkl"
        embeddings_file = self.index_path / "embeddings.npy"
        
        if index_file.exists():
            self.index = faiss.read_index(str(index_file))
        
        if papers_file.exists():
            with open(papers_file, 'rb') as f:
                self.papers = pickle.load(f)
        
        if embeddings_file.exists():
            self.paper_embeddings = np.load(embeddings_file)
        
        # Rebuild BM25
        if self.papers:
            all_texts = [f"{p.title} {p.abstract}".lower().split() for p in self.papers]
            self.bm25 = BM25Okapi(all_texts)


def create_rag_system(config=None):
    """Factory function"""
    if config is None:
        from ..config import get_production_config
        config = get_production_config().rag
    
    return ScientificRAG(
        model_name=config.model_name,
        index_path=config.index_path,
        pubmed_cache=config.pubmed_cache,
        arxiv_cache=config.arxiv_cache,
        top_k=config.top_k,
        rerank_top_k=config.rerank_top_k
    )
