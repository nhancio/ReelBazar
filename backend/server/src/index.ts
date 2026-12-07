import app from './app';
import { startConductorScheduler } from './conductor/scheduler';

const PORT = process.env.RAVA_PORT || 4000;

app.listen(PORT, () => {
  console.log(`Rava server running on port ${PORT}`);
  startConductorScheduler();
});
