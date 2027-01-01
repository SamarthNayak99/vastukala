import {createApp} from './app.mjs';
const app=await createApp();
const demo=process.argv.includes('--demo');
const port=demo?3000:Number(process.env.PORT||3001);
const host=demo&&process.argv.includes('--host')?'0.0.0.0':'127.0.0.1';
app.listen(port,host,()=>console.log(`Vastukala ready at http://${host}:${port}`));
