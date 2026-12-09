import { useRef, useState } from 'react';
import { Modal } from './Modal.jsx';
import { Icon } from './Icon.jsx';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';

// Шаг 1 — выбор способа: файл, буфер обмена или ссылка.
// Шаг 2 — действие выбранного способа и вставка картинки в заметку.

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

const MODES = [
  {
    id: 'file',
    title: 'С компьютера',
    desc: 'PNG, JPEG, WEBP или GIF до 5 МБ',
    icon: 'upload',
  },
  {
    id: 'clipboard',
    title: 'Из буфера обмена',
    desc: 'Скопированная картинка',
    icon: 'clipboard',
  },
  {
    id: 'link',
    title: 'По ссылке',
    desc: 'Адрес изображения в интернете',
    icon: 'link',
  },
];

const MODE_TITLES = { file: 'Файл с компьютера', clipboard: 'Изображение из буфера', link: 'Изображение по ссылке' };

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}

function readAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(blob);
  });
}

export function ImageDialog({ onClose, onInsert }) {
  const toast = useToast();
  const [mode, setMode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [link, setLink] = useState('');
  const fileInputRef = useRef(null);

  const resetPreview = () => {
    if (preview) URL.revokeObjectURL(preview);
    setPreview('');
    setFile(null);
  };

  const selectMode = (nextMode) => {
    resetPreview();
    setMode(nextMode);
  };

  const backToModes = () => {
    resetPreview();
    setLink('');
    setMode(null);
  };

  const validateFile = (candidate) => {
    if (!candidate) return false;
    if (!ALLOWED_TYPES.includes(candidate.type)) {
      toast.error('Поддерживаются PNG, JPEG, WEBP и GIF');
      return false;
    }
    if (candidate.size > MAX_BYTES) {
      toast.error('Картинка больше 5 МБ');
      return false;
    }
    return true;
  };

  const chooseFile = (candidate) => {
    if (!validateFile(candidate)) return;
    resetPreview();
    setFile(candidate);
    setPreview(URL.createObjectURL(candidate));
  };

  const insertUploaded = async (blob) => {
    setBusy(true);
    try {
      const dataUrl = await readAsDataUrl(blob);
      const result = await api.uploads.create(dataUrl);
      onInsert(result.url);
      toast.success('Изображение добавлено');
      onClose();
    } catch (error) {
      if (error.status !== 401) toast.error(error.message || 'Не удалось загрузить изображение');
    } finally {
      setBusy(false);
    }
  };

  const handleFileInsert = () => {
    if (!file) {
      fileInputRef.current?.click();
      return;
    }
    insertUploaded(file);
  };

  const handleClipboardInsert = async () => {
    if (!navigator.clipboard?.read) {
      toast.error('Браузер не поддерживает чтение буфера. Вставьте картинку через Ctrl+V в заметке.');
      return;
    }
    setBusy(true);
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageType = item.types.find((type) => ALLOWED_TYPES.includes(type));
        if (!imageType) continue;
        const blob = await item.getType(imageType);
        if (!validateFile(blob)) return;
        await insertUploaded(blob);
        return;
      }
      toast.error('В буфере обмена нет картинки');
    } catch {
      toast.error('Нет доступа к буферу обмена. Разрешите доступ в браузере или вставьте через Ctrl+V.');
    } finally {
      setBusy(false);
    }
  };

  const handleLinkInsert = () => {
    const url = link.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) {
      toast.error('Ссылка должна начинаться с http:// или https://');
      return;
    }
    onInsert(url);
    onClose();
  };

  const footer = mode ? (
    <>
      <button type="button" className="btn btn--ghost" onClick={backToModes} disabled={busy}>
        <Icon name="arrowLeft" size={16} />
        Другой способ
      </button>
      {mode === 'file' ? (
        <button type="button" className="btn btn--primary" onClick={handleFileInsert} disabled={busy}>
          {busy ? 'Загрузка…' : file ? 'Вставить изображение' : 'Выбрать файл'}
        </button>
      ) : null}
      {mode === 'clipboard' ? (
        <button type="button" className="btn btn--primary" onClick={handleClipboardInsert} disabled={busy}>
          {busy ? 'Загрузка…' : 'Вставить из буфера'}
        </button>
      ) : null}
      {mode === 'link' ? (
        <button type="button" className="btn btn--primary" onClick={handleLinkInsert} disabled={busy || !link.trim()}>
          Вставить
        </button>
      ) : null}
    </>
  ) : null;

  return (
    <Modal title="Добавить изображение" onClose={onClose} footer={footer}>
      {!mode ? (
        <div className="image-dialog">
          <p className="image-dialog__hint">Выберите, откуда взять картинку:</p>
          <div className="image-dialog__modes">
            {MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                className="image-dialog__mode"
                onClick={() => selectMode(item.id)}
              >
                <span className="image-dialog__mode-icon">
                  <Icon name={item.icon} size={20} />
                </span>
                <span className="image-dialog__mode-text">
                  <span className="image-dialog__mode-title">{item.title}</span>
                  <span className="image-dialog__mode-desc">{item.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {mode === 'file' ? (
        <div
          className="image-dialog"
          onDragOver={(event) => {
            event.preventDefault();
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
          }}
          onDrop={(event) => {
            event.preventDefault();
            const candidate = event.dataTransfer?.files?.[0];
            if (candidate) chooseFile(candidate);
          }}
        >
          <p className="image-dialog__step">{MODE_TITLES.file}</p>
          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_TYPES.join(',')}
            className="visually-hidden"
            onChange={(event) => chooseFile(event.target.files?.[0])}
          />
          {preview ? (
            <div className="image-dialog__preview">
              <img src={preview} alt="Предпросмотр" />
              <div className="image-dialog__file-meta">
                <span className="image-dialog__file-name">{file?.name}</span>
                <span className="image-dialog__file-size">{formatSize(file?.size ?? 0)}</span>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="image-dialog__dropzone"
              onClick={() => fileInputRef.current?.click()}
            >
              <Icon name="upload" size={22} />
              <span>Нажмите или перетащите файл</span>
              <span className="image-dialog__dropzone-hint">PNG, JPEG, WEBP, GIF — до 5 МБ</span>
            </button>
          )}
        </div>
      ) : null}

      {mode === 'clipboard' ? (
        <div className="image-dialog">
          <p className="image-dialog__step">{MODE_TITLES.clipboard}</p>
          <p className="image-dialog__hint">
            Скопируйте картинку в другом приложении, затем нажмите «Вставить из буфера».
          </p>
        </div>
      ) : null}

      {mode === 'link' ? (
        <div className="image-dialog">
          <p className="image-dialog__step">{MODE_TITLES.link}</p>
          <label className="image-dialog__field">
            <span>Адрес изображения</span>
            <input
              type="url"
              value={link}
              onChange={(event) => setLink(event.target.value)}
              placeholder="https://example.com/image.png"
              autoFocus
            />
          </label>
        </div>
      ) : null}
    </Modal>
  );
}
