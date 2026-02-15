'use client';

import { useRouter } from 'next/navigation';
import { Activity, Brain, Zap, Sparkles, Network, Database } from 'lucide-react';

export default function HomePage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-cyan-50">
      {/* Hero Section */}
      <div className="container mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-4 mb-6">
            <div className="relative">
              <Brain className="w-20 h-20 text-teal-500" />
              <Sparkles className="w-8 h-8 text-cyan-500 absolute -top-2 -right-2 animate-pulse" />
            </div>
            <h1 className="text-8xl font-extrabold text-gradient">AURORA</h1>
          </div>
          <p className="text-3xl font-semibold text-gray-800 mb-4">
            Automated Neuroscientist Platform
          </p>
          <p className="text-lg text-gray-600 max-w-3xl mx-auto mb-12 leading-relaxed">
            Real-time cognitive state mapping from multimodal neural signals.
            <br />
            Hierarchical manifold learning. Scientific literature grounding.
          </p>
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => router.push('/experiments')}
              className="btn-primary px-10 py-4 text-lg font-bold"
            >
              Launch Dashboard
            </button>
            <button
              onClick={() => router.push('/experiments/new')}
              className="btn-secondary px-10 py-4 text-lg font-bold"
            >
              New Experiment
            </button>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mt-24">
          <FeatureCard
            icon={<Activity className="w-10 h-10" />}
            title="Multimodal Fusion"
            description="EEG, EMG, HRV, GSR, Eye Tracking → 128D embeddings"
            color="teal"
          />
          <FeatureCard
            icon={<Network className="w-10 h-10" />}
            title="Hierarchical Manifold"
            description="HDBSCAN clustering with O(log N) state search"
            color="cyan"
          />
          <FeatureCard
            icon={<Zap className="w-10 h-10" />}
            title="Temporal Coherence"
            description="Kalman + HMM smoothing for robust tracking"
            color="blue"
          />
          <FeatureCard
            icon={<Database className="w-10 h-10" />}
            title="Scientific RAG"
            description="PubMed + arXiv grounding for hypothesis generation"
            color="purple"
          />
        </div>

        {/* Stats */}
        <div className="grid md:grid-cols-4 gap-6 mt-24">
          <StatCard value="<50ms" label="Encoding Latency" />
          <StatCard value="<200ms" label="Total Pipeline" />
          <StatCard value="O(log N)" label="Search Complexity" />
          <StatCard value="5 Agents" label="Autonomous Systems" />
        </div>

        {/* Scientific Credentials */}
        <div className="mt-24 max-w-4xl mx-auto">
          <div className="card-gradient p-8 text-center">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">
              Built for AI4Science
            </h2>
            <p className="text-gray-600 leading-relaxed">
              AURORA combines state-of-the-art deep learning with computational neuroscience
              to create an autonomous scientific discovery platform. Real-time neural decoding
              meets hierarchical representation learning for unprecedented insights into
              cognitive dynamics.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
  color,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  color: 'teal' | 'cyan' | 'blue' | 'purple';
}) {
  const colorClasses = {
    teal: 'text-teal-600 bg-gradient-to-br from-teal-50 to-teal-100 border-teal-300',
    cyan: 'text-cyan-600 bg-gradient-to-br from-cyan-50 to-cyan-100 border-cyan-300',
    blue: 'text-blue-600 bg-gradient-to-br from-blue-50 to-blue-100 border-blue-300',
    purple: 'text-purple-600 bg-gradient-to-br from-purple-50 to-purple-100 border-purple-300',
  };

  return (
    <div className={`card-flat border-2 ${colorClasses[color]} hover-lift hover:shadow-xl transition-all duration-300`}>
      <div className="mb-4 flex items-center justify-center w-16 h-16 bg-white rounded-xl shadow-sm">
        {icon}
      </div>
      <h3 className="text-xl font-bold mb-3 text-gray-800">{title}</h3>
      <p className="text-sm text-gray-600 leading-relaxed">{description}</p>
    </div>
  );
}

function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="metric-card-gradient text-center hover-lift">
      <div className="text-5xl font-extrabold text-gradient mb-3">{value}</div>
      <div className="text-sm font-semibold text-gray-600 uppercase tracking-wide">{label}</div>
    </div>
  );
}
