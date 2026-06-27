import express from 'express'
import multer from 'multer'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()

app.use(cors())

// Files saved to D:\RAG_example\uploads\
const storage = multer.diskStorage({
  destination: path.join(__dirname, 'uploads'),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`
    cb(null, `${unique}-${file.originalname}`)
  },
})

const upload = multer({ storage })

app.post('/upload', upload.array('files'), (req, res) => {
  const saved = req.files.map((f) => ({
    originalName: f.originalname,
    savedAs: f.filename,
    size: f.size,
    path: f.path,
  }))
  res.json({ success: true, files: saved })
})

app.listen(3001, () => {
  console.log('Upload server running at http://localhost:3001')
  console.log('Files saved to: ' + path.join(__dirname, 'uploads'))
})
