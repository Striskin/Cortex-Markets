// Profile.jsx
import React, {useState, useEffect} from 'react'
import API from '../services/api'
import '../styles/Profile.css'


export default function Profile(){
const [subscribed, setSubscribed] = useState(false)


useEffect(()=>{
// fetch user info in production; here we just check mocked flag
// skipped for brevity
},[])


async function subscribe(){
try{
await API.post('/user/subscribe',{card_last4:'4242'})
setSubscribed(true)
alert('Subscribed at $10.99 (fake)')
}catch(e){alert('sub fail')}
}
async function unsubscribe(){
try{ await API.post('/user/unsubscribe'); setSubscribed(false); alert('Unsubscribed') }catch(e){alert('fail')}
}


return (
<div className="panel" style={{maxWidth:640}}>
<h2>Profile</h2>
<p>Subscription: {subscribed ? 'Active' : 'Inactive'}</p>
{!subscribed && <button className='btn' onClick={subscribe}>Subscribe $10.99 / month</button>}
{subscribed && <button className='btn' onClick={unsubscribe}>Unsubscribe</button>}
</div>
)
}