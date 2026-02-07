import React, {useState} from 'react'
import { Link, useNavigate } from 'react-router-dom'


export default function Navbar(){
const token = localStorage.getItem('ctoken')
const navigate = useNavigate()
const [hoveredLink, setHoveredLink] = useState(null)

function logout(){
localStorage.removeItem('ctoken')
navigate('/')
}

const navLinkStyle = {
  transition: 'all 0.3s ease',
  cursor: 'pointer'
}

return (
<nav style={{background:'#070707',padding:12,borderBottom:'1px solid #222'}}>
<div className="container" style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
<div style={{display:'flex',gap:20,alignItems:'center'}}>
<Link to='/' 
  onMouseEnter={() => setHoveredLink('logo')}
  onMouseLeave={() => setHoveredLink(null)}
  style={{
    ...navLinkStyle,
    fontWeight:800,
    color:'#ff8a33',
    fontSize:20,
    transform: hoveredLink === 'logo' ? 'scale(1.05)' : 'scale(1)',
    textShadow: hoveredLink === 'logo' ? '0 0 10px rgba(255,138,51,0.6)' : 'none'
  }}>Cortex Markets</Link>
<Link to='/' 
  onMouseEnter={() => setHoveredLink('home')}
  onMouseLeave={() => setHoveredLink(null)}
  style={{
    ...navLinkStyle,
    color:'#bdbdbd',
    transform: hoveredLink === 'home' ? 'scale(1.08)' : 'scale(1)',
    textShadow: hoveredLink === 'home' ? '0 0 8px rgba(189,189,189,0.5)' : 'none'
  }}>Home</Link>
</div>
<div style={{display:'flex',gap:12}}>
{!token && <Link to='/signup' 
  onMouseEnter={() => setHoveredLink('signup')}
  onMouseLeave={() => setHoveredLink(null)}
  className='btn'
  style={{
    ...navLinkStyle,
    transform: hoveredLink === 'signup' ? 'scale(1.08)' : 'scale(1)',
    boxShadow: hoveredLink === 'signup' ? '0 0 12px rgba(189,189,189,0.5)' : 'none'
  }}>Sign up</Link>}
{!token && <Link to='/login' 
  onMouseEnter={() => setHoveredLink('login')}
  onMouseLeave={() => setHoveredLink(null)}
  className='btn' 
  style={{
    ...navLinkStyle,
    background:'#ff8a33',
    transform: hoveredLink === 'login' ? 'scale(1.08)' : 'scale(1)',
    boxShadow: hoveredLink === 'login' ? '0 0 15px rgba(255,138,51,0.7)' : 'none'
  }}>Log in</Link>}
{token && <Link to='/profile' 
  onMouseEnter={() => setHoveredLink('profile')}
  onMouseLeave={() => setHoveredLink(null)}
  className='btn' 
  style={{
    ...navLinkStyle,
    background:'#222',
    color:'#ff8a33',
    transform: hoveredLink === 'profile' ? 'scale(1.08)' : 'scale(1)',
    boxShadow: hoveredLink === 'profile' ? '0 0 12px rgba(255,138,51,0.6)' : 'none'
  }}>Profile</Link>}
{token && <button 
  onMouseEnter={() => setHoveredLink('logout')}
  onMouseLeave={() => setHoveredLink(null)}
  className='btn' 
  onClick={logout}
  style={{
    ...navLinkStyle,
    transform: hoveredLink === 'logout' ? 'scale(1.08)' : 'scale(1)',
    boxShadow: hoveredLink === 'logout' ? '0 0 12px rgba(189,189,189,0.5)' : 'none'
  }}>Logout</button>}
</div>
</div>
</nav>
)
}