const CHUNK_SIZE = 5 * 1024 * 1024 // 5Mb

export interface FileSource {
    getChunk(chunk: number): Promise<Blob | null>
    url(): string
}

class BlobFileSource implements FileSource {
    file: File
    cachedUrl: string | undefined

    constructor(file: File) {
        this.file = file
    }

    async getChunk(chunk: number) {
        if (chunk < 1) {
            throw new Error(
                `Invalid chunk number: ${chunk}, numeration starts from 1`,
            )
        }

        let chunks = Math.ceil(this.file.size / CHUNK_SIZE)
        console.log("CHUNK", chunks, chunk)
        if (chunk > chunks) return null

        let start = (chunk - 1) * CHUNK_SIZE
        let end = Math.min(start + CHUNK_SIZE, this.file.size)
        let slice = this.file.slice(start, end)
        return new Blob([await slice.arrayBuffer()])
    }

    url() {
        if (this.cachedUrl === undefined) {
            this.cachedUrl = URL.createObjectURL(this.file)
        }
        return this.cachedUrl
    }
}

/*
class LocalFileSource implements FileSource {
    path: string

    constructor(path: string) {
        this.path = path
    }

    async getChunk(chunk: number) {
        // TODO not implemented
        return null
    }
}
*/

export { CHUNK_SIZE, BlobFileSource }
