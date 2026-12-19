import express from "express"
import mongoose from "mongoose"
import cors from "cors"
import dotenv from "dotenv"
import client from "prom-client"

import userRouter from "./routes/userRoute.js"
import taskRouter from "./routes/taskRoute.js"
import forgotPasswordRouter from "./routes/forgotPassword.js"

//app config
dotenv.config()
const app = express()
const port = process.env.PORT || 8000
mongoose.set('strictQuery', true);

//prometheus metrics (CPU/RAM cua process Node + so request HTTP)
client.collectDefaultMetrics({ prefix: "todo_backend_" })
const httpRequests = new client.Counter({
    name: "todo_backend_http_requests_total",
    help: "Tong so HTTP request",
    labelNames: ["method", "route", "status"],
})
const httpDuration = new client.Histogram({
    name: "todo_backend_http_request_duration_seconds",
    help: "Thoi gian xu ly HTTP request",
    labelNames: ["method", "route", "status"],
    buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
})
const dbUp = new client.Gauge({
    name: "todo_backend_mongodb_connected",
    help: "1 neu backend dang ket noi MongoDB",
    collect() { this.set(mongoose.connection.readyState === 1 ? 1 : 0) },
})

//middlewares
app.use(express.json())
app.use(cors())
app.use((req, res, next) => {
    const end = httpDuration.startTimer()
    res.on("finish", () => {
        const route = req.baseUrl + (req.route ? req.route.path : "")
        const labels = { method: req.method, route: route || "unknown", status: res.statusCode }
        httpRequests.inc(labels)
        end(labels)
    })
    next()
})

//db config (tu dong thu lai neu MongoDB chua san sang)
const connectDB = () => {
    mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true })
        .then(() => console.log("DB Connected"))
        .catch((err) => {
            console.log("DB connect error:", err.message, "- retry in 5s")
            setTimeout(connectDB, 5000)
        })
}
connectDB()

//health check + metrics
app.get("/api/health", (req, res) => {
    const ok = mongoose.connection.readyState === 1
    res.status(ok ? 200 : 503).json({ status: ok ? "ok" : "db_disconnected" })
})
app.get("/metrics", async (req, res) => {
    res.set("Content-Type", client.register.contentType)
    res.end(await client.register.metrics())
})

//api endpoints
app.use("/api/user", userRouter)
app.use("/api/task", taskRouter)
app.use("/api/forgotPassword", forgotPasswordRouter)

//listen
app.listen(port, () => console.log(`Listening on port ${port}`))
