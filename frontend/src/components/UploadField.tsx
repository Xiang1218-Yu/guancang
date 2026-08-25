import { useRef, useState } from 'react';
import { uploadFile, fileUrl } from '../api/misc';
import { useToast } from '../hooks/useToast';

interface Props {
  value: string[];
  onChange: (keys: string[]) => void;
  disabled?: boolean;
  hint?: string;
}

export default function UploadField({ value, onChange, disabled, hint }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const keys = [...value];
      for (const file of Array.from(files)) {
        const key = await uploadFile(file);
        keys.push(key);
      }
      onChange(keys);
      toast('影像上传成功', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : '上传失败', 'error');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const remove = (key: string) => onChange(value.filter((k) => k !== key));

  return (
    <div className="upload-field">
      <div className="upload-thumbs">
        {value.map((key) => (
          <div key={key} className="upload-thumb">
            <img src={fileUrl(key)} alt="影像" />
            {!disabled && (
              <button type="button" className="thumb-remove" onClick={() => remove(key)}>
                ×
              </button>
            )}
          </div>
        ))}
        {!disabled && (
          <button
            type="button"
            className="upload-add"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? '上传中…' : '＋ 添加影像'}
          </button>
        )}
      </div>
      {hint && <div className="field-hint">{hint}</div>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  );
}
