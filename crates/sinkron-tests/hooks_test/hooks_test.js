const http = require("http")

let TRIGGER = undefined

const readText = (req, cb) => {
    let body = ""
    req.setEncoding("utf8")
    req.on("data", (chunk) => {
        body += chunk
    })
    req.on("end", () => {
        cb(body)
    })
}

const server = http.createServer((req, res) => {
    // For any provided token "token-<ID>" authorizes it as "user-<ID>"
    if (req.method === "POST" && req.url.startsWith("/auth")) {
        const match = req.url.match(/^\/auth\/token-(.+)$/)
        if (match === null) {
            console.log(`Couldn't authorize, token: ${req.url}`)
            res.writeHead(401)
            res.end()
        } else {
            const id = match[1]
            console.log(`Authorized user: user-${id}`)
            res.writeHead(200, { "Content-type": "text/plain" })
            res.end(`user-${id}`)
        }
        return
    }

    if (req.method === "POST" && req.url === "/trigger") {
        readText(req, (text) => {
            console.log("Received trigger: " + text)
            TRIGGER = text
            res.end()
        })
        return
    }

    if (req.method === "GET" && req.url === "/check_trigger") {
        console.log("Check trigger")
        res.end(TRIGGER)
        return
    }

    res.writeHead(404)
    res.end()
})

server.listen(80)
