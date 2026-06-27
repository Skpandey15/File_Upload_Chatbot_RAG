import { useState, useRef, useCallback } from 'react'

const formatSize = (bytes) => {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

const getFileIcon = (type) => {
  if (type.startsWith('image/')) return '🖼️'
  if (type.startsWith('video/')) return '🎬'
  if (type.startsWith('audio/')) return '🎵'
  if (type === 'application/pdf') return '📄'
  if (type.includes('zip') || type.includes('tar') || type.includes('rar')) return '🗜️'
  if (type.includes('word') || type.includes('document')) return '📝'
  if (type.includes('sheet') || type.includes('excel')) return '📊'
  if (type.includes('presentation') || type.includes('powerpoint')) return '📑'
  if (type.startsWith('text/')) return '📃'
  return '📁'
}

export default function FileUpload() {
  const [files, setFiles] = useState([])
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)

  const addFiles = useCallback((newFiles) => {
    const entries = Array.from(newFiles).map((file) => ({
      id: crypto.randomUUID(),
      file,
      progress: 0,
      status: 'pending', // pending | uploading | done | error
      error: null,
    }))
    setFiles((prev) => [...prev, ...entries])
    entries.forEach((entry) => simulateUpload(entry.id, entry.file))
  }, [])

  const simulateUpload = (id, file) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, status: 'uploading' } : f))
    )

    const formData = new FormData()
    formData.append('files', file)

    const xhr = new XMLHttpRequest()
    xhr.open('POST', 'http://localhost:8000/upload')

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        const progress = (e.loaded / e.total) * 100
        setFiles((prev) =>
          prev.map((f) => (f.id === id ? { ...f, progress } : f))
        )
      }
    }

    xhr.onload = () => {
      if (xhr.status === 200) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === id ? { ...f, progress: 100, status: 'done' } : f
          )
        )
      } else {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === id ? { ...f, status: 'error', error: 'Upload failed' } : f
          )
        )
      }
    }

    xhr.onerror = () => {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === id ? { ...f, status: 'error', error: 'Network error' } : f
        )
      )
    }

    xhr.send(formData)
  }

  const removeFile = (id) => {
    setFiles((prev) => prev.filter((f) => f.id !== id))
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files)
  }

  const onDragOver = (e) => {
    e.preventDefault()
    setDragging(true)
  }

  return (
    <div className="uploader">
      <h1>File Upload</h1>
      <p className="subtitle">Upload any type of file — drag & drop or browse</p>

      <div
        className={`drop-zone ${dragging ? 'dragging' : ''}`}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={() => setDragging(false)}
        onClick={() => inputRef.current.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current.click()}
      >
        <div className="drop-icon">⬆️</div>
        <p className="drop-primary">Drop files here or <span className="link">browse</span></p>
        <p className="drop-secondary">Any file type • No size limit</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => addFiles(e.target.files)}
        />
      </div>

      {files.length > 0 && (
        <ul className="file-list">
          {files.map(({ id, file, progress, status }) => (
            <li key={id} className={`file-item ${status}`}>
              <span className="file-icon">{getFileIcon(file.type)}</span>
              <div className="file-info">
                <div className="file-meta">
                  <span className="file-name">{file.name}</span>
                  <span className="file-size">{formatSize(file.size)}</span>
                </div>
                {status !== 'done' && (
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${progress}%` }} />
                  </div>
                )}
              </div>
              <div className="file-actions">
                {status === 'done' && <span className="badge done">✓ Done</span>}
                {status === 'uploading' && (
                  <span className="badge uploading">{Math.round(progress)}%</span>
                )}
                <button
                  className="remove-btn"
                  onClick={() => removeFile(id)}
                  title="Remove"
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {files.length > 0 && (
        <div className="summary">
          {files.filter((f) => f.status === 'done').length} / {files.length} uploaded
          {files.some((f) => f.status !== 'done') && (
            <button className="clear-btn" onClick={() => setFiles([])}>
              Clear all
            </button>
          )}
        </div>
      )}
    </div>
  )
}
