import { createServer } from './socket'

const port = Number(process.env.PORT ?? 3011)
const botDelayMs = Number(process.env.BOT_DELAY_MS ?? 800)
const allowSeed = process.env.ALLOW_SEED === '1'

const { httpServer } = createServer({ botDelayMs, allowSeed })
httpServer.listen(port, () => {
  console.log(`Big Two server on http://localhost:${port}`)
})
