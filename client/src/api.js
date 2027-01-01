export async function api(path,options={}) {
 const response=await fetch(`/api${path}`,{credentials:'same-origin',...options,headers:{'Content-Type':'application/json',...options.headers}});
 if(response.status===401&&!/^\/(admin|auth|account)\//.test(path))window.dispatchEvent(new Event('visitor-expired'));
 const data=await response.json();if(!response.ok)throw new Error(data.error||'The request failed.');return data;
}
