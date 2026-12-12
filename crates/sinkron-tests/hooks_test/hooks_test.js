const http = require("http")

let CREATE_TRIGGER = undefined
let UPDATE_TRIGGER = undefined
let DELETE_TRIGGER = undefined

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

    // Store trigger in variable
    if (req.method === "POST" && req.url === "/create_trigger") {
        console.log("Received create trigger")
        readText(req, (text) => {
            CREATE_TRIGGER = text
            res.end()
        })
        return
    }

    if (req.method === "POST" && req.url === "/update_trigger") {
        console.log("Received update trigger")
        readText(req, (text) => {
            UPDATE_TRIGGER = text
            res.end()
        })
        return
    }

    if (req.method === "POST" && req.url === "/delete_trigger") {
        console.log("Received delete trigger")
        readText(req, (text) => {
            DELETE_TRIGGER = text
            res.end()
        })
        return
    }

    // Respond with last received trigger
    if (req.method === "GET" && req.url === "/create_trigger_check") {
        res.end(CREATE_TRIGGER)
        return
    }

    if (req.method === "GET" && req.url === "/update_trigger_check") {
        res.end(UPDATE_TRIGGER)
        return
    }

    if (req.method === "GET" && req.url === "/delete_trigger_check") {
        res.end(DELETE_TRIGGER)
        return
    }

    res.writeHead(404)
    res.end()
})

server.listen(80)
