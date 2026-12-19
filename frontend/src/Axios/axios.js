import axios from "axios"
const instance = axios.create({
    // Localhost: REACT_APP_API_URL=http://localhost:8000/api (file frontend/.env)
    // Docker / VPS: de trong -> goi "/api", Nginx se proxy sang backend
    baseURL: process.env.REACT_APP_API_URL || "/api"
})
export default instance