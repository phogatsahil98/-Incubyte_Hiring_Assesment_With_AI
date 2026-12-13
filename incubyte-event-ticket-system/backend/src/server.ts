import 'dotenv/config';
import { app } from './app';
import { seedAdmin } from './db';
seedAdmin();
const port=Number(process.env.PORT||4000);
app.listen(port,()=>console.log(`API listening on http://localhost:${port}`));
