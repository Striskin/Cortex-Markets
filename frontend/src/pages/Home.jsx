// Home.jsx
import React, {useState, useEffect} from 'react'
import API from '../services/api'
import '../styles/Home.css'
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

export default function Home(){
const [symbol, setSymbol] = useState('AAPL')
const [period, setPeriod] = useState('1mo')
const [data, setData] = useState(null)
const [chartType, setChartType] = useState('line')
const [predictions, setPredictions] = useState(null)
const [loadingPrediction, setLoadingPrediction] = useState(false)
const [hoveredBtn, setHoveredBtn] = useState(null)


useEffect(()=>{ fetchData() }, [symbol, period])


async function fetchData(){
try{
const res = await API.get('/stock', {params:{symbol, period, interval:'1d'}})
setData(res.data.data)
setPredictions(null)
}catch(e){
console.error(e)
setData(null)
}
}

async function runPrediction(modelName){
setLoadingPrediction(true)
try{
const res = await API.get('/ml/predict', {params:{symbol, model: modelName}})
setPredictions({model: modelName, data: res.data.predictions})
}catch(e){
alert(`${modelName} prediction failed: ${e.message}`)
setPredictions(null)
}finally{
setLoadingPrediction(false)
}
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
<Line type="monotone" dataKey="close" stroke="#8884d8" name="Close" />
<Line type="monotone" dataKey="open" stroke="#82ca9d" name="Open" />
</LineChart>
</ResponsiveContainer>
)}
{chartType === 'area' && (
<ResponsiveContainer width="100%" height={400}>
<AreaChart data={chartData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
<CartesianGrid strokeDasharray="3 3" />
<XAxis dataKey="date" />
<YAxis />
<Tooltip />
<Legend />
<Area type="monotone" dataKey="close" fill="#8884d8" stroke="#8884d8" name="Close" />
<Area type="monotone" dataKey="open" fill="#82ca9d" stroke="#82ca9d" name="Open" />
</AreaChart>
</ResponsiveContainer>
)}
{chartType === 'candle' && (
<div style={{width: '100%', overflowX: 'auto'}}>
<CandlestickChart data={chartData} />
</div>
)}

{/* Prediction Section */}
<div style={{marginTop: 20, paddingTop: 20, borderTop: '1px solid #ddd'}}>
<h4>🤖 Predictions</h4>
<div style={{display: 'flex', gap: 8, marginBottom: 12}}>
<button onClick={() => runPrediction('sentiment')} 
  onMouseEnter={() => setHoveredBtn('pred-sentiment')} 
  onMouseLeave={() => setHoveredBtn(null)}
  disabled={loadingPrediction} 
  style={{
    ...buttonStyle,
    backgroundColor: '#28a745',
    color: '#fff',
    opacity: loadingPrediction ? 0.6 : 1,
    ...(hoveredBtn === 'pred-sentiment' && !loadingPrediction && {transform: 'scale(1.08)', boxShadow: '0 0 15px rgba(40,167,69,0.7)'})
  }}>
  {loadingPrediction ? 'Loading...' : 'Sentiment Model'}
</button>
<button onClick={() => runPrediction('lstm')} 
  onMouseEnter={() => setHoveredBtn('pred-lstm')} 
  onMouseLeave={() => setHoveredBtn(null)}
  disabled={loadingPrediction} 
  style={{
    ...buttonStyle,
    backgroundColor: '#28a745',
    color: '#fff',
    opacity: loadingPrediction ? 0.6 : 1,
    ...(hoveredBtn === 'pred-lstm' && !loadingPrediction && {transform: 'scale(1.08)', boxShadow: '0 0 15px rgba(40,167,69,0.7)'})
  }}>
  {loadingPrediction ? 'Loading...' : 'LSTM Model'}
</button>
<button onClick={() => runPrediction('xgboost')} 
  onMouseEnter={() => setHoveredBtn('pred-xgb')} 
  onMouseLeave={() => setHoveredBtn(null)}
  disabled={loadingPrediction} 
  style={{
    ...buttonStyle,
    backgroundColor: '#28a745',
    color: '#fff',
    opacity: loadingPrediction ? 0.6 : 1,
    ...(hoveredBtn === 'pred-xgb' && !loadingPrediction && {transform: 'scale(1.08)', boxShadow: '0 0 15px rgba(40,167,69,0.7)'})
  }}>
  {loadingPrediction ? 'Loading...' : 'XGBoost Model'}
</button>
</div>
{predictions && (
<div style={{backgroundColor: '#1a1a2e', color: '#e0e0e0', padding: 16, borderRadius: 6, maxHeight: 250, overflowY: 'auto', border: '2px solid #16213e', boxShadow: '0 0 20px rgba(0,150,200,0.3)'}}>
<strong style={{color: '#00d4ff'}}>{predictions.model.toUpperCase()} Predictions (Next 10 days):</strong>
<pre style={{fontSize: 12, marginTop: 12, fontFamily: 'monospace', color: '#00ff88'}}>
{predictions.data.map((p, i) => `Day ${String(i+1).padStart(2, ' ')}: $${p.toFixed(2)}`).join('\n')}
</pre>
</div>
)}
</div>
</div>
)
}


return (
<div>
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
)
}