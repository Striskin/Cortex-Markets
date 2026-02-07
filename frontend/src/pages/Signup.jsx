// Signup.jsx
import React, {useState} from 'react'
import API from '../services/api'
import { useNavigate } from 'react-router-dom'
import '../styles/Signup.css'


export default function Signup(){
const [email,setEmail] = useState('')
const [password,setPassword] = useState('')
const nav = useNavigate()


async function submit(e){
e.preventDefault()
try{
const res = await API.post('/auth/signup',{email,password})
localStorage.setItem('ctoken', res.data.token)
nav('/')
}catch(err){
alert('Signup failed')
}
}


return (
<div className="panel" style={{maxWidth:420}}>
<h2>Sign up</h2>
<form onSubmit={submit}>
<div style={{marginBottom:8}}>
<input className="input" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
</div>
<div style={{marginBottom:8}}>
<input className="input" placeholder="Password" type="password" value={password} onChange={e=>setPassword(e.target.value)} />
</div>
<button className="btn">Create account</button>
</form>
</div>
)
}