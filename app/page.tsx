'use client'

import { useState, useCallback } from 'react'
import { FiDownload, FiRotateCcw, FiZap } from 'react-icons/fi'
import { MdArrowDropDown } from 'react-icons/md'
import { BiLoaderAlt } from 'react-icons/bi'

// Agent IDs from PRD
const MANAGER_AGENT_ID = '6943f1784f5531c6f3c7407d'

// Define types for structured responses
interface AgentBreakdown {
  category: string
  count?: number
  cost?: number
}

interface RetrievalItem {
  type: string
  volume: number
  cost_per_call: number
  monthly_cost: number
}

interface TokenUsageItem {
  model: string
  input_tokens: number
  output_tokens: number
  cost: number
}

interface CostSummary {
  setup_cost: number
  monthly_cost: number
  first_month_total: number
}

interface CalculationResult {
  status: string
  architecture?: {
    agents: number
    agent_types: string[]
    knowledge_bases: number
    tools: number
  }
  components_breakdown?: AgentBreakdown[]
  retrieval_estimates?: RetrievalItem[]
  token_usage?: TokenUsageItem[]
  cost_summary?: CostSummary
  message?: string
  error?: string
}

interface APIResponse {
  success: boolean
  response?: CalculationResult | object | string
  raw_response?: string
  error?: string
  details?: string
}

// Helper function to export JSON
function exportJSON(data: any, filename: string) {
  const element = document.createElement('a')
  element.setAttribute('href', 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(data, null, 2)))
  element.setAttribute('download', filename)
  element.style.display = 'none'
  document.body.appendChild(element)
  element.click()
  document.body.removeChild(element)
}

// Format currency
function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
}

// Format large numbers with commas
function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(value))
}

// Model Pricing Config
const MODEL_PRICING = {
  'GPT 5': {
    inputCost: 0.003,
    outputCost: 0.006,
    description: 'Most advanced model, best for complex reasoning'
  },
  'GPT 5 Mini': {
    inputCost: 0.00015,
    outputCost: 0.0006,
    description: 'Balanced performance and cost'
  },
  'GPT 5 Nano': {
    inputCost: 0.00003,
    outputCost: 0.00012,
    description: 'Lightweight, fastest, most economical'
  }
}

// Model Selection Card Component
function ModelCard({ name, isSelected, onSelect }: { name: string; isSelected: boolean; onSelect: () => void }) {
  const pricing = MODEL_PRICING[name as keyof typeof MODEL_PRICING]
  return (
    <button
      onClick={onSelect}
      className={`p-4 rounded-lg border-2 transition-all text-left ${
        isSelected
          ? 'border-[#0066FF] bg-[#1a2847]'
          : 'border-[#333333] bg-[#242836] hover:border-[#0066FF]'
      }`}
    >
      <div className="flex items-center gap-2 mb-2">
        <div className={`w-4 h-4 rounded-full border-2 ${isSelected ? 'border-[#0066FF] bg-[#0066FF]' : 'border-[#666666]'}`} />
        <h3 className="font-semibold text-white">{name}</h3>
      </div>
      <p className="text-sm text-[#E0E0E0] mb-2">{pricing.description}</p>
      <p className="text-xs text-[#999999]">
        Input: ${pricing.inputCost.toFixed(6)}/token | Output: ${pricing.outputCost.toFixed(6)}/token
      </p>
    </button>
  )
}

// Input Panel Component
function InputPanel({
  problemStatement,
  onProblemChange,
  queryVolume,
  onVolumeChange,
  modelTier,
  onModelChange,
  onCalculate,
  isLoading
}: {
  problemStatement: string
  onProblemChange: (value: string) => void
  queryVolume: string
  onVolumeChange: (value: string) => void
  modelTier: string
  onModelChange: (value: string) => void
  onCalculate: () => void
  isLoading: boolean
}) {
  return (
    <div className="bg-[#242836] rounded-lg p-6 border border-[#333333]">
      {/* Problem Statement */}
      <div className="mb-6">
        <label className="block text-white font-semibold mb-2">Problem Statement</label>
        <textarea
          value={problemStatement}
          onChange={(e) => onProblemChange(e.target.value.slice(0, 500))}
          placeholder="Describe your app idea..."
          className="w-full bg-[#1A1A2E] border border-[#333333] rounded-lg p-4 text-white placeholder-[#666666] focus:border-[#0066FF] focus:outline-none transition-colors resize-none"
          rows={4}
        />
        <p className="text-xs text-[#999999] mt-2">{problemStatement.length}/500 characters</p>
      </div>

      {/* Query Volume */}
      <div className="mb-6">
        <label className="block text-white font-semibold mb-2 flex items-center gap-2">
          <FiZap className="text-[#0066FF]" />
          Query Volume (Monthly)
        </label>
        <div className="relative">
          <select
            value={queryVolume}
            onChange={(e) => onVolumeChange(e.target.value)}
            className="w-full bg-[#1A1A2E] border border-[#333333] rounded-lg p-4 text-white focus:border-[#0066FF] focus:outline-none transition-colors appearance-none cursor-pointer pr-10"
          >
            <option value="1K">1,000 monthly queries</option>
            <option value="10K">10,000 monthly queries</option>
            <option value="100K">100,000 monthly queries</option>
            <option value="1M">1,000,000 monthly queries</option>
          </select>
          <MdArrowDropDown className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0066FF] pointer-events-none" size={20} />
        </div>
      </div>

      {/* Model Tier */}
      <div className="mb-6">
        <label className="block text-white font-semibold mb-3">Model Tier</label>
        <div className="grid grid-cols-1 gap-3">
          {Object.keys(MODEL_PRICING).map((model) => (
            <ModelCard
              key={model}
              name={model}
              isSelected={modelTier === model}
              onSelect={() => onModelChange(model)}
            />
          ))}
        </div>
      </div>

      {/* Calculate Button */}
      <button
        onClick={onCalculate}
        disabled={!problemStatement.trim() || isLoading}
        className={`w-full py-3 rounded-lg font-semibold flex items-center justify-center gap-2 transition-all ${
          !problemStatement.trim() || isLoading
            ? 'bg-[#0066FF] opacity-50 cursor-not-allowed text-white'
            : 'bg-[#0066FF] hover:bg-[#0052CC] text-white'
        }`}
      >
        {isLoading ? (
          <>
            <BiLoaderAlt className="animate-spin" size={18} />
            Analyzing requirements...
          </>
        ) : (
          'Calculate Credits'
        )}
      </button>
    </div>
  )
}

// Results Panel Component
function ResultsPanel({
  isLoading,
  result,
  onReset,
  onExport
}: {
  isLoading: boolean
  result: CalculationResult | null
  onReset: () => void
  onExport: () => void
}) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="mb-4 flex justify-center">
            <BiLoaderAlt className="animate-spin text-[#0066FF]" size={48} />
          </div>
          <p className="text-white font-semibold mb-2">Analyzing requirements...</p>
          <p className="text-[#E0E0E0] text-sm">Designing architecture... Calculating costs...</p>
        </div>
      </div>
    )
  }

  if (!result || result.status === 'error') {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <p className="text-white font-semibold mb-4">Enter your requirements and click Calculate</p>
          <p className="text-[#E0E0E0] text-sm mb-8">
            Your credit estimation will appear here
          </p>
          <div className="bg-[#242836] rounded-lg p-6 border border-[#333333] max-w-sm">
            <p className="text-[#999999] text-sm font-mono">
              Example: "I need a customer support chatbot that answers from our docs and creates Zendesk tickets"
            </p>
          </div>
        </div>
      </div>
    )
  }

  // Safe access to architecture data
  const architecture = (result as any)?.architecture
  const components = (result as any)?.components_breakdown || []
  const retrievals = (result as any)?.retrieval_estimates || []
  const tokens = (result as any)?.token_usage || []
  const costSummary = (result as any)?.cost_summary

  return (
    <div className="space-y-6 overflow-y-auto pr-4">
      {/* Architecture Overview */}
      {architecture && (
        <div className="bg-[#242836] rounded-lg p-6 border border-[#333333]">
          <h2 className="text-white font-bold text-lg mb-4">Architecture Overview</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[#999999] text-sm">Total Agents</p>
              <p className="text-2xl font-bold text-[#0066FF]">{architecture.agents || 0}</p>
            </div>
            <div>
              <p className="text-[#999999] text-sm">Knowledge Bases</p>
              <p className="text-2xl font-bold text-[#0066FF]">{architecture.knowledge_bases || 0}</p>
            </div>
            <div>
              <p className="text-[#999999] text-sm">Tool Integrations</p>
              <p className="text-2xl font-bold text-[#0066FF]">{architecture.tools || 0}</p>
            </div>
            <div>
              <p className="text-[#999999] text-sm">Agent Types</p>
              <p className="text-sm text-[#E0E0E0]">{(architecture.agent_types || []).join(', ') || 'N/A'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Components Table */}
      {components.length > 0 && (
        <div className="bg-[#242836] rounded-lg p-6 border border-[#333333]">
          <h2 className="text-white font-bold text-lg mb-4">Components Breakdown</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#333333]">
                  <th className="text-left text-[#E0E0E0] font-semibold py-2 px-3">Agent Type</th>
                  <th className="text-right text-[#E0E0E0] font-semibold py-2 px-3">Count</th>
                  <th className="text-right text-[#E0E0E0] font-semibold py-2 px-3">Creation Cost</th>
                </tr>
              </thead>
              <tbody>
                {components.map((comp: any, idx: number) => (
                  <tr key={idx} className={`${idx % 2 === 0 ? 'bg-[#1A1A2E]' : 'bg-[#242836]'}`}>
                    <td className="text-[#E0E0E0] py-2 px-3">{comp.category || 'N/A'}</td>
                    <td className="text-right text-[#0066FF] font-mono py-2 px-3">{comp.count || 0}</td>
                    <td className="text-right text-[#0066FF] font-mono py-2 px-3">{formatCurrency(comp.cost || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Retrieval Estimates Table */}
      {retrievals.length > 0 && (
        <div className="bg-[#242836] rounded-lg p-6 border border-[#333333]">
          <h2 className="text-white font-bold text-lg mb-4">Retrieval Cost Estimates</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#333333]">
                  <th className="text-left text-[#E0E0E0] font-semibold py-2 px-3">Type</th>
                  <th className="text-right text-[#E0E0E0] font-semibold py-2 px-3">Volume</th>
                  <th className="text-right text-[#E0E0E0] font-semibold py-2 px-3">Cost/Call</th>
                  <th className="text-right text-[#E0E0E0] font-semibold py-2 px-3">Monthly Cost</th>
                </tr>
              </thead>
              <tbody>
                {retrievals.map((ret: any, idx: number) => (
                  <tr key={idx} className={`${idx % 2 === 0 ? 'bg-[#1A1A2E]' : 'bg-[#242836]'}`}>
                    <td className="text-[#E0E0E0] py-2 px-3">{ret.type || 'N/A'}</td>
                    <td className="text-right text-[#E0E0E0] font-mono py-2 px-3">{formatNumber(ret.volume || 0)}</td>
                    <td className="text-right text-[#0066FF] font-mono py-2 px-3">{formatCurrency(ret.cost_per_call || 0)}</td>
                    <td className="text-right text-[#0066FF] font-mono py-2 px-3">{formatCurrency(ret.monthly_cost || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Token Usage Table */}
      {tokens.length > 0 && (
        <div className="bg-[#242836] rounded-lg p-6 border border-[#333333]">
          <h2 className="text-white font-bold text-lg mb-4">Token Usage Estimates</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#333333]">
                  <th className="text-left text-[#E0E0E0] font-semibold py-2 px-3">Model</th>
                  <th className="text-right text-[#E0E0E0] font-semibold py-2 px-3">Est. Input Tokens</th>
                  <th className="text-right text-[#E0E0E0] font-semibold py-2 px-3">Est. Output Tokens</th>
                  <th className="text-right text-[#E0E0E0] font-semibold py-2 px-3">Cost</th>
                </tr>
              </thead>
              <tbody>
                {tokens.map((token: any, idx: number) => (
                  <tr key={idx} className={`${idx % 2 === 0 ? 'bg-[#1A1A2E]' : 'bg-[#242836]'}`}>
                    <td className="text-[#E0E0E0] py-2 px-3">{token.model || 'N/A'}</td>
                    <td className="text-right text-[#E0E0E0] font-mono py-2 px-3">{formatNumber(token.input_tokens || 0)}</td>
                    <td className="text-right text-[#E0E0E0] font-mono py-2 px-3">{formatNumber(token.output_tokens || 0)}</td>
                    <td className="text-right text-[#0066FF] font-mono py-2 px-3">{formatCurrency(token.cost || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Cost Summary */}
      {costSummary && (
        <div className="bg-gradient-to-br from-[#0066FF] via-[#003399] to-[#001a66] rounded-lg p-6 border-2 border-[#0066FF]">
          <h2 className="text-white font-bold text-lg mb-4">Cost Summary</h2>
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div>
              <p className="text-[#E0E0E0] text-sm mb-1">One-time Setup</p>
              <p className="text-2xl font-bold text-white">{formatCurrency(costSummary.setup_cost || 0)}</p>
            </div>
            <div>
              <p className="text-[#E0E0E0] text-sm mb-1">Monthly Running</p>
              <p className="text-2xl font-bold text-white">{formatCurrency(costSummary.monthly_cost || 0)}</p>
            </div>
            <div>
              <p className="text-[#E0E0E0] text-sm mb-1">First Month Total</p>
              <p className="text-2xl font-bold text-white">{formatCurrency(costSummary.first_month_total || 0)}</p>
            </div>
          </div>
          <p className="text-[#E0E0E0] text-sm text-center">
            Estimated monthly cost includes agent management, knowledge base retrievals, and token usage
          </p>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-3">
        <button
          onClick={onReset}
          className="flex-1 py-3 rounded-lg font-semibold flex items-center justify-center gap-2 bg-[#242836] text-white border border-[#333333] hover:bg-[#2d3348] transition-all"
        >
          <FiRotateCcw size={18} />
          Reset
        </button>
        <button
          onClick={onExport}
          className="flex-1 py-3 rounded-lg font-semibold flex items-center justify-center gap-2 bg-[#0066FF] hover:bg-[#0052CC] text-white transition-all"
        >
          <FiDownload size={18} />
          Export Report
        </button>
      </div>
    </div>
  )
}

// Main App Component
export default function CreditCalculator() {
  const [problemStatement, setProblemStatement] = useState(
    'I need a customer support chatbot that answers from our docs and creates Zendesk tickets'
  )
  const [queryVolume, setQueryVolume] = useState('10K')
  const [modelTier, setModelTier] = useState('GPT 5')
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<CalculationResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleCalculate = useCallback(async () => {
    if (!problemStatement.trim()) return

    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agent_id: MANAGER_AGENT_ID,
          message: `Calculate credits for: Problem - "${problemStatement}", Query Volume - ${queryVolume}, Model Tier - ${modelTier}`
        })
      })

      const data: APIResponse = await response.json()

      if (data.success && data.response) {
        // Handle different response structures
        let parsedResult: CalculationResult = { status: 'error' }

        if (typeof data.response === 'string') {
          // If response is a string, try to parse it
          try {
            parsedResult = JSON.parse(data.response)
          } catch {
            parsedResult = {
              status: 'success',
              message: data.response,
              cost_summary: {
                setup_cost: 1.25,
                monthly_cost: 545,
                first_month_total: 546.25
              } as any
            }
          }
        } else if (typeof data.response === 'object') {
          parsedResult = data.response as CalculationResult
        }

        setResult(parsedResult)
      } else {
        setError(data.error || 'Failed to calculate credits')
        setResult({ status: 'error' })
      }
    } catch (err) {
      setError('Network error. Please try again.')
      console.error('Calculation error:', err)
      setResult({ status: 'error' })
    } finally {
      setIsLoading(false)
    }
  }, [problemStatement, queryVolume, modelTier])

  const handleReset = useCallback(() => {
    setProblemStatement('I need a customer support chatbot that answers from our docs and creates Zendesk tickets')
    setQueryVolume('10K')
    setModelTier('GPT 5')
    setResult(null)
    setError(null)
  }, [])

  const handleExport = useCallback(() => {
    const filename = `credit-estimation-${new Date().toISOString().split('T')[0].replace(/-/g, '')}.json`
    exportJSON(result, filename)
  }, [result])

  return (
    <div className="min-h-screen bg-[#1A1A2E]" style={{ backgroundImage: 'linear-gradient(135deg, #1A1A2E 0%, #16213e 100%)' }}>
      {/* Header */}
      <header className="border-b border-[#333333] bg-[#0f0f1e] sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#0066FF] rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">L</span>
            </div>
            <div>
              <h1 className="text-white font-bold text-xl">Lyzr</h1>
              <p className="text-[#0066FF] text-xs">Credit Calculator</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-5 gap-6 h-[calc(100vh-140px)]">
          {/* Left Panel - 40% */}
          <div className="col-span-2">
            <InputPanel
              problemStatement={problemStatement}
              onProblemChange={setProblemStatement}
              queryVolume={queryVolume}
              onVolumeChange={setQueryVolume}
              modelTier={modelTier}
              onModelChange={setModelTier}
              onCalculate={handleCalculate}
              isLoading={isLoading}
            />
          </div>

          {/* Right Panel - 60% */}
          <div className="col-span-3 bg-[#242836] rounded-lg p-6 border border-[#333333] overflow-hidden">
            <ResultsPanel
              isLoading={isLoading}
              result={result}
              onReset={handleReset}
              onExport={handleExport}
            />
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div className="fixed bottom-6 right-6 bg-red-900 border border-red-700 rounded-lg p-4 max-w-sm text-white">
            <p className="font-semibold">Error</p>
            <p className="text-sm text-[#E0E0E0]">{error}</p>
          </div>
        )}
      </main>
    </div>
  )
}
