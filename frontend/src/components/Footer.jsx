import React from 'react'

export default function Footer() {
  return (
    <footer style={{
      background: '#070707',
      borderTop: '1px solid #222',
      padding: '20px 12px',
      marginTop: '40px',
      color: '#bdbdbd',
      textAlign: 'center',
      fontSize: '14px'
    }}>
      <div className="container">
        <div style={{ marginBottom: '10px', fontWeight: '500' }}>
          &copy; 2026 Cortex Markets. All rights reserved.
        </div>
        <div style={{ 
          fontSize: '12px', 
          color: '#888',
          lineHeight: '1.6',
          maxWidth: '800px',
          margin: '0 auto'
        }}>
          <strong style={{ color: '#ff8a33' }}>⚠️ Disclaimer:</strong> This application uses machine learning and artificial intelligence models trained on historical market data to make price predictions. These predictions are NOT guaranteed to be accurate and should be used for educational and simulation purposes only. Do not solely rely on these predictions for real financial decisions. Always conduct your own research and consult with a financial advisor before making investment decisions.
        </div>
      </div>
    </footer>
  )
}
