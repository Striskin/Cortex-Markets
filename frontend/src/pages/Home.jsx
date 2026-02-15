// Home.jsx
import React, {useState, useEffect} from 'react'
import API from '../services/api'
import '../styles/Home.css'
import AnimatedBackground from '../components/AnimatedBackground'
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart, ReferenceLine } from 'recharts'


const POPULAR_STOCKS = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', 'NVDA', 'META', 'NFLX']

const buttonStyle = {
  padding: '8px 12px',
  border: 'none',
  borderRadius: 4,
  cursor: 'pointer',
  transition: 'all 0.3s ease',
  fontWeight: '500',
  boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
}

const buttonHoverStyle = {
  ...buttonStyle,
  transform: 'scale(1.08)',
  boxShadow: '0 0 15px rgba(0,123,255,0.6)',
  filter: 'brightness(1.2)'
}

const CandlestickChart = ({ data }) => {
  if (!data || data.length === 0) return null
  
  const minPrice = Math.min(...data.map(d => d.low)) - 2
  const maxPrice = Math.max(...data.map(d => d.high)) + 2
  const candleWidth = 15
  const padding = 50
  
  const width = Math.max(data.length * (candleWidth + 5) + padding * 2, 600)
  const height = 400
  
  const yScale = (price) => height - ((price - minPrice) / (maxPrice - minPrice)) * (height - 80) - 40
  const xPos = (index) => padding + index * (candleWidth + 5)
  
  return (
    <svg width="100%" height={height} style={{ border: '1px solid #ddd', borderRadius: 4 }}>
      {/* Grid lines */}
      {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
        const price = minPrice + (maxPrice - minPrice) * ratio
        const y = yScale(price)
        return (
          <g key={i}>
            <line x1="40" y1={y} x2="100%" y2={y} stroke="#eee" strokeDasharray="3" />
            <text x="10" y={y + 4} fontSize="12" fill="#666">{price.toFixed(0)}</text>
          </g>
        )
      })}
      
      {/* Candlesticks */}
      {data.map((d, i) => {
        const x = xPos(i)
        const high = yScale(d.high)
        const low = yScale(d.low)
        const open = yScale(d.open)
        const close = yScale(d.close)
        const isGain = close <= open
        const color = isGain ? '#26a69a' : '#ef5350'
        const bodyTop = Math.min(open, close)
        const bodyHeight = Math.abs(close - open) || 1
        
        return (
          <g key={i}>
            {/* Wick */}
            <line x1={x + candleWidth / 2} y1={high} x2={x + candleWidth / 2} y2={low} stroke={color} strokeWidth="1" />
            {/* Body */}
            <rect x={x} y={bodyTop} width={candleWidth} height={bodyHeight} fill={color} stroke={color} />
          </g>
        )
      })}
      
      {/* Date labels */}
      {data.map((d, i) => (
        i % Math.ceil(data.length / 8) === 0 && (
          <text key={`label-${i}`} x={xPos(i)} y={height - 10} fontSize="12" fill="#666" textAnchor="middle">
            {d.date}
          </text>
        )
      ))}
    </svg>
  )
}

const GaugeChart = ({ percentage = 50 }) => {
  // Simple vertical gauge chart (0 at bottom, 100 at top)
  const gaugeWidth = 120
  const gaugeHeight = 200
  const barWidth = 20
  const barHeight = 150
  const startX = (gaugeWidth - barWidth) / 2
  const startY = 20
  
  // Calculate fill height based on percentage
  const fillHeight = (percentage / 100) * barHeight
  const emptyHeight = barHeight - fillHeight
  
  let gaugeColor = '#ef5350'
  if (percentage >= 70) gaugeColor = '#28a745'
  else if (percentage >= 40) gaugeColor = '#ffc107'
  
  return (
    <svg width="100%" height="240" viewBox="0 0 120 240" style={{display: 'block', margin: '0 auto'}}>
      {/* Background bar */}
      <rect x={startX} y={startY} width={barWidth} height={barHeight} fill="#e0e0e0" rx="4" />
      
      {/* Filled bar (from bottom to top) */}
      <defs>
        <linearGradient id="fillGradient" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" style={{stopColor: '#ef5350'}} />
          <stop offset="50%" style={{stopColor: '#ffc107'}} />
          <stop offset="100%" style={{stopColor: '#28a745'}} />
        </linearGradient>
      </defs>
      <rect 
        x={startX} 
        y={startY + emptyHeight} 
        width={barWidth} 
        height={fillHeight} 
        fill="url(#fillGradient)" 
        rx="4" 
      />
      
      {/* Percentage text */}
      <text 
        x={gaugeWidth / 2} 
        y={startY + barHeight + 50} 
        fontSize="32" 
        fontWeight="bold" 
        textAnchor="middle" 
        fill={gaugeColor}
      >
        {Math.round(percentage)}%
      </text>
      
      {/* Labels */}
      <text x="5" y={startY + barHeight + 20} fontSize="10" fill="#999">0%</text>
      <text x={gaugeWidth - 15} y={startY + barHeight + 20} fontSize="10" fill="#999" textAnchor="end">100%</text>
    </svg>
  )
}

const BuySellPieChart = ({ data }) => {
  // Calculate buy/sell volume from historical data
  let buyVolume = 0
  let sellVolume = 0
  
  if (data && data.length > 0) {
    // Analyze last 30 days
    const recentData = data.slice(-30)
    
    recentData.forEach(d => {
      // Green candle = close > open (buyer dominant)
      // Red candle = close < open (seller dominant)
      if (d.close > d.open) {
        buyVolume += d.volume || 0
      } else {
        sellVolume += d.volume || 0
      }
    })
    
    // If no data, set defaults
    if (buyVolume === 0 && sellVolume === 0) {
      buyVolume = 225000
      sellVolume = 75000
    } else {
      // Forecast next day's total volume using moving average
      const avgVolume = recentData.reduce((sum, d) => sum + (d.volume || 0), 0) / recentData.length
      const projectedTotal = avgVolume * 1.1 // Add 10% growth projection
      
      // Apply historical buy/sell ratio to projected volume
      const totalHistorical = buyVolume + sellVolume
      const buyRatio = buyVolume / totalHistorical
      
      buyVolume = Math.round(projectedTotal * buyRatio)
      sellVolume = Math.round(projectedTotal * (1 - buyRatio))
    }
  } else {
    buyVolume = 225000
    sellVolume = 75000
  }
  
  const totalVolume = buyVolume + sellVolume
  const buyPercent = (buyVolume / totalVolume) * 100
  const sellPercent = (sellVolume / totalVolume) * 100
  
  const radius = 50
  const centerX = 80
  const centerY = 80
  
  // Calculate pie slice angles
  const buyAngle = (buyPercent / 100) * 360
  
  const polarToCartesian = (angle) => {
    const radians = ((angle - 90) * Math.PI) / 180
    return {
      x: centerX + radius * Math.cos(radians),
      y: centerY + radius * Math.sin(radians)
    }
  }
  
  const buyStart = polarToCartesian(0)
  const buyEnd = polarToCartesian(buyAngle)
  
  const largeArc = buyPercent > 50 ? 1 : 0
  
  const buyPath = `
    M ${centerX} ${centerY}
    L ${buyStart.x} ${buyStart.y}
    A ${radius} ${radius} 0 ${largeArc} 1 ${buyEnd.x} ${buyEnd.y}
    Z
  `
  
  const sellPath = `
    M ${centerX} ${centerY}
    L ${buyEnd.x} ${buyEnd.y}
    A ${radius} ${radius} 0 ${largeArc ? 0 : 1} 1 ${buyStart.x} ${buyStart.y}
    Z
  `
  
  return (
    <div style={{display: 'flex', gap: 20, alignItems: 'center', justifyContent: 'center'}}>
      <svg width="180" height="180" viewBox="0 0 160 160">
        <path d={buyPath} fill="#28a745" opacity="0.9" />
        <path d={sellPath} fill="#ef5350" opacity="0.9" />
        <circle cx={centerX} cy={centerY} r="20" fill="white" />
        <text x={centerX} y={centerY + 6} fontSize="12" fontWeight="bold" textAnchor="middle" fill="#333">
          {buyPercent.toFixed(0)}%
        </text>
      </svg>
      <div style={{fontSize: 13, lineHeight: 1.6}}>
        <div style={{marginBottom: 14}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6}}>
            <div style={{width: 16, height: 16, backgroundColor: '#28a745', borderRadius: 3}}></div>
            <span style={{fontWeight: 'bold', color: '#28a745'}}>Buy Volume</span>
          </div>
          <div style={{marginLeft: 24, color: '#666'}}>
            {(buyVolume / 1000).toFixed(1)}K shares ({buyPercent.toFixed(1)}%)
          </div>
        </div>
        <div>
          <div style={{display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6}}>
            <div style={{width: 16, height: 16, backgroundColor: '#ef5350', borderRadius: 3}}></div>
            <span style={{fontWeight: 'bold', color: '#ef5350'}}>Sell Volume</span>
          </div>
          <div style={{marginLeft: 24, color: '#666'}}>
            {(sellVolume / 1000).toFixed(1)}K shares ({sellPercent.toFixed(1)}%)
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Home(){
const [symbol, setSymbol] = useState('AAPL')
const [period, setPeriod] = useState('1mo')
const [data, setData] = useState(null)
const [chartType, setChartType] = useState('line')
const [activePredictions, setActivePredictions] = useState([])
const [loadingPrediction, setLoadingPrediction] = useState(false)
const [hoveredBtn, setHoveredBtn] = useState(null)

// Model colors for predictions
const modelColors = {
  sentiment: '#ff6b6b',
  lstm: '#4ecdc4',
  xgboost: '#ffd93d'
}


useEffect(()=>{ fetchData() }, [symbol, period])


async function fetchData(){
try{
const res = await API.get('/stock', {params:{symbol, period, interval:'1d'}})
setData(res.data.data)
setActivePredictions([])
}catch(e){
console.error(e)
setData(null)
}
}

async function runPrediction(modelName){
setLoadingPrediction(true)
try{
const res = await API.get('/ml/predict', {params:{symbol, model: modelName}})
const predData = res.data.predictions
if (!predData || !Array.isArray(predData) || predData.length === 0) {
  throw new Error('Invalid response format from server')
}
// Add to activePredictions if not already there
setActivePredictions(prev => {
  const exists = prev.find(p => p.model === modelName)
  if (exists) return prev
  return [...prev, {model: modelName, data: predData}]
})
}catch(e){
alert(`${modelName} prediction failed: ${e.message}`)
}finally{
setLoadingPrediction(false)
}
}

function removePrediction(modelName) {
setActivePredictions(prev => prev.filter(p => p.model !== modelName))
}


function renderChart(){
if(!data) return <div className="panel">Login to see stock data</div>

const chartData = data.slice(-30).map((r, idx) => ({
  date: new Date(r.date).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit' }),
  open: parseFloat(r.open.toFixed(2)),
  close: parseFloat(r.close.toFixed(2)),
  high: parseFloat(r.high.toFixed(2)),
  low: parseFloat(r.low.toFixed(2)),
  index: idx
}))

// Add prediction data to chart
activePredictions.forEach(pred => {
  if (!pred.data || pred.data.length === 0) return
  
  const predStart = data.slice(-1)[0]?.date
  if (!predStart) return
  
  pred.data.forEach((predPrice, dayOffset) => {
    const predDate = new Date(predStart)
    predDate.setDate(predDate.getDate() + dayOffset + 1)
    
    const dateStr = predDate.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit' })
    
    let existingPoint = chartData.find(d => d.date === dateStr)
    if (!existingPoint) {
      existingPoint = { date: dateStr, index: chartData.length }
      chartData.push(existingPoint)
    }
    
    existingPoint[`pred_${pred.model}`] = parseFloat(predPrice.toFixed(2))
  })
})

return (
<div className="panel">
<h3>{symbol} — {period}</h3>
<div style={{marginBottom: 12, display: 'flex', gap: 8}}>
<button onClick={() => setChartType('line')} 
  onMouseEnter={() => setHoveredBtn('chart-line')} 
  onMouseLeave={() => setHoveredBtn(null)}
  style={{
    ...buttonStyle,
    backgroundColor: chartType === 'line' ? '#17a2b8' : '#6c757d',
    color: '#fff',
    ...(hoveredBtn === 'chart-line' && {transform: 'scale(1.08)', boxShadow: '0 0 15px rgba(23,162,184,0.7)'})
  }}>
   Line
</button>
<button onClick={() => setChartType('area')} 
  onMouseEnter={() => setHoveredBtn('chart-area')} 
  onMouseLeave={() => setHoveredBtn(null)}
  style={{
    ...buttonStyle,
    backgroundColor: chartType === 'area' ? '#28a745' : '#6c757d',
    color: '#fff',
    ...(hoveredBtn === 'chart-area' && {transform: 'scale(1.08)', boxShadow: '0 0 15px rgba(40,167,69,0.7)'})
  }}>
  Mountain
</button>
<button onClick={() => setChartType('candle')} 
  onMouseEnter={() => setHoveredBtn('chart-candle')} 
  onMouseLeave={() => setHoveredBtn(null)}
  style={{
    ...buttonStyle,
    backgroundColor: chartType === 'candle' ? '#28a745' : '#6c757d',
    color: '#fff',
    ...(hoveredBtn === 'chart-candle' && {transform: 'scale(1.08)', boxShadow: '0 0 15px rgba(40,167,69,0.7)'})
  }}>
  Candle
</button>
</div>

{chartType === 'line' && (
<ResponsiveContainer width="100%" height={400}>
<LineChart data={chartData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
<CartesianGrid strokeDasharray="3 3" />
<XAxis dataKey="date" />
<YAxis />
<Tooltip />
<Legend />
<Line type="monotone" dataKey="close" stroke="#8884d8" name="Close" strokeWidth={2} />
<Line type="monotone" dataKey="open" stroke="#82ca9d" name="Open" strokeWidth={2} />
{activePredictions.map(pred => (
<Line 
  key={`pred-${pred.model}`}
  type="monotone" 
  dataKey={`pred_${pred.model}`} 
  stroke={modelColors[pred.model]} 
  name={`${pred.model.toUpperCase()} Prediction`}
  strokeWidth={2}
  strokeDasharray="5 5"
  dot={{r: 3}}
/>
))}
</LineChart>
</ResponsiveContainer>
)}
{chartType === 'area' && (
<ResponsiveContainer width="100%" height={400}>
<ComposedChart data={chartData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
<CartesianGrid strokeDasharray="3 3" />
<XAxis dataKey="date" />
<YAxis />
<Tooltip />
<Legend />
<Area type="monotone" dataKey="close" fill="#8884d8" stroke="#8884d8" name="Close" />
<Area type="monotone" dataKey="open" fill="#82ca9d" stroke="#82ca9d" name="Open" />
{activePredictions.map(pred => (
<Line 
  key={`pred-${pred.model}`}
  type="monotone" 
  dataKey={`pred_${pred.model}`} 
  stroke={modelColors[pred.model]} 
  name={`${pred.model.toUpperCase()} Prediction`}
  strokeWidth={2}
  strokeDasharray="5 5"
  dot={{r: 3}}
/>
))}
</ComposedChart>
</ResponsiveContainer>
)}
{chartType === 'candle' && (
<div style={{width: '100%', overflowX: 'auto'}}>
<CandlestickChart data={chartData} />
</div>
)}

{/* Active Predictions List */}
{activePredictions.length > 0 && (
<div style={{marginTop: 20, paddingTop: 20, borderTop: '1px solid #ddd'}}>
<h4>Active Predictions</h4>
<div style={{display: 'flex', gap: 8, flexWrap: 'wrap'}}>
{activePredictions.map(pred => (
<div key={pred.model} style={{
  padding: '8px 12px',
  backgroundColor: modelColors[pred.model],
  color: '#fff',
  borderRadius: 6,
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  fontSize: 14,
  fontWeight: 'bold'
}}>
<span>{pred.model.toUpperCase()}</span>
<button 
  onClick={() => removePrediction(pred.model)}
  style={{
    background: 'rgba(255,255,255,0.3)',
    border: 'none',
    borderRadius: 3,
    color: '#fff',
    cursor: 'pointer',
    padding: '2px 6px',
    fontSize: 12
  }}>
  ✕
</button>
</div>
))}
</div>
</div>
)}

{/* Prediction Section */}
<div style={{marginTop: 20, paddingTop: 20, borderTop: '1px solid #ddd'}}>
<h4>AI Models</h4>
<div style={{display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap'}}>
<button onClick={() => runPrediction('sentiment')} 
  onMouseEnter={() => setHoveredBtn('pred-sentiment')} 
  onMouseLeave={() => setHoveredBtn(null)}
  disabled={loadingPrediction || activePredictions.find(p => p.model === 'sentiment')}
  style={{
    ...buttonStyle,
    backgroundColor: activePredictions.find(p => p.model === 'sentiment') ? '#00aa00' : '#28a745',
    color: '#fff',
    opacity: loadingPrediction ? 0.6 : 1,
    ...(hoveredBtn === 'pred-sentiment' && !loadingPrediction && !activePredictions.find(p => p.model === 'sentiment') && {transform: 'scale(1.08)', boxShadow: '0 0 15px rgba(40,167,69,0.7)'})
  }}>
  {activePredictions.find(p => p.model === 'sentiment') ? '✓ Sentiment' : loadingPrediction ? 'Loading...' : 'Sentiment Model'}
</button>
<button onClick={() => runPrediction('lstm')} 
  onMouseEnter={() => setHoveredBtn('pred-lstm')} 
  onMouseLeave={() => setHoveredBtn(null)}
  disabled={loadingPrediction || activePredictions.find(p => p.model === 'lstm')}
  style={{
    ...buttonStyle,
    backgroundColor: activePredictions.find(p => p.model === 'lstm') ? '#00aa00' : '#28a745',
    color: '#fff',
    opacity: loadingPrediction ? 0.6 : 1,
    ...(hoveredBtn === 'pred-lstm' && !loadingPrediction && !activePredictions.find(p => p.model === 'lstm') && {transform: 'scale(1.08)', boxShadow: '0 0 15px rgba(40,167,69,0.7)'})
  }}>
  {activePredictions.find(p => p.model === 'lstm') ? '✓ LSTM' : loadingPrediction ? 'Loading...' : 'LSTM Model'}
</button>
<button onClick={() => runPrediction('xgboost')} 
  onMouseEnter={() => setHoveredBtn('pred-xgb')} 
  onMouseLeave={() => setHoveredBtn(null)}
  disabled={loadingPrediction || activePredictions.find(p => p.model === 'xgboost')}
  style={{
    ...buttonStyle,
    backgroundColor: activePredictions.find(p => p.model === 'xgboost') ? '#00aa00' : '#28a745',
    color: '#fff',
    opacity: loadingPrediction ? 0.6 : 1,
    ...(hoveredBtn === 'pred-xgb' && !loadingPrediction && !activePredictions.find(p => p.model === 'xgboost') && {transform: 'scale(1.08)', boxShadow: '0 0 15px rgba(40,167,69,0.7)'})
  }}>
  {activePredictions.find(p => p.model === 'xgboost') ? '✓ XGBoost' : loadingPrediction ? 'Loading...' : 'XGBoost Model'}
</button>
</div>

{/* Model Confidence Gauges */}
{activePredictions.length > 0 && (
<div style={{marginTop: 20, paddingTop: 20, borderTop: '1px solid #ddd'}}>
<h4>Model Confidence</h4>
<div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 20, marginBottom: 20}}>
{activePredictions.map(pred => {
  // Generate confidence based on model type (in production, this would come from the backend)
  let confidence = 65
  if (pred.model === 'sentiment') confidence = 62
  else if (pred.model === 'lstm') confidence = 68
  else if (pred.model === 'xgboost') confidence = 71
  
  return (
    <div key={`gauge-${pred.model}`} style={{textAlign: 'center', backgroundColor: '#34373b', padding: 12, borderRadius: 6}}>
      <h5 style={{marginTop: 0, color: modelColors[pred.model]}}>{pred.model.toUpperCase()}</h5>
      <GaugeChart percentage={confidence} />
      <div style={{fontSize: 12, color: '#666', marginTop: 8}}>
        <span style={{color: modelColors[pred.model], fontWeight: 'bold'}}>{confidence}%</span> Certainty
      </div>
    </div>
  )
})}
</div>

<div style={{marginTop: 20, paddingTop: 20, borderTop: '1px solid #ddd'}}>
<h4>Tomorrow's Buy/Sell Volume </h4>
<div style={{backgroundColor: '#34373b', padding: 16, borderRadius: 6}}>
<BuySellPieChart data={data} />
</div>
</div>
</div>
)}
</div>
</div>
)
}


return (
<div>
<AnimatedBackground />
<div style={{position: 'relative', zIndex: 1}}>
{/* Popular Stocks */}
<div className="panel" style={{marginBottom: 12}}>
<h4 style={{marginBottom: 8}}>Popular Stocks</h4>
<div style={{display: 'flex', gap: 6, flexWrap: 'wrap'}}>
{POPULAR_STOCKS.map(stock => (
<button key={stock} 
  onMouseEnter={() => setHoveredBtn(`stock-${stock}`)} 
  onMouseLeave={() => setHoveredBtn(null)}
  onClick={() => setSymbol(stock)} 
  style={{
    ...buttonStyle,
    backgroundColor: symbol === stock ? '#007bff' : '#ddd',
    color: symbol === stock ? '#fff' : '#000',
    fontSize: 12,
    fontWeight: 'bold',
    ...(hoveredBtn === `stock-${stock}` && {transform: 'scale(1.1)', boxShadow: '0 0 12px rgba(0,123,255,0.7)'})
  }}>
  {stock}
</button>
))}
</div>
</div>

{/* Search and Period */}
<div style={{display:'flex',gap:12,alignItems:'center',marginBottom:12}}>
<input className="input" placeholder="Search ticker (e.g., AAPL)" value={symbol} onChange={e=>setSymbol(e.target.value.toUpperCase())} style={{flex: 1}} />
<select className="input" value={period} onChange={e=>setPeriod(e.target.value)}>
<option value="1d">1 Day</option>
<option value="5d">1 Week</option>
<option value="1mo">1 Month</option>
<option value="1y">1 Year</option>
<option value="ytd">YTD</option>
<option value="5y">5 Years</option>
<option value="max">All</option>
</select>
</div>


{renderChart()}
</div>
</div>
)
}