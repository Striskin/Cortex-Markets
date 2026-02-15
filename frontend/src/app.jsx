import React from 'react'
import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Profile from './pages/Profile'


export default function App(){
return (
<div style={{display: 'flex', flexDirection: 'column', minHeight: '100vh'}}>
<Navbar />
<div className="container" style={{flex: 1}}>
<Routes>
<Route path="/" element={<Home/>} />
<Route path="/login" element={<Login/>} />
<Route path="/signup" element={<Signup/>} />
<Route path="/profile" element={<Profile/>} />
</Routes>
</div>
<Footer />
</div>
)
}