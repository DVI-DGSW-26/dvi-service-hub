import { fitSize } from './fitSize'

/** 원본은 읽었는데 그 크기로 풀 메모리가 없다 — 형식이 틀린 것(그 밖의 throw)과 안내를 가른다 */
export class ImageTooLargeError extends Error {}

/** 풀지 않고 크기만 읽는다(<img> 는 그릴 때 푼다). EXIF 회전을 따른 크기다. 못 읽는 형식이면 throw */
function naturalSize(file: File) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('unreadable image'))
    }
    img.src = url
  })
}

/**
 * 고른 그림을 긴 변 max px 이하로 줄인 data URL 로 — 사진 원본을 그대로 두면 브라우저 저장 공간(5MB 안팎)을 넘는다.
 * 원본 크기로 풀지 않고 처음부터 줄인 크기로 푼다 — 2억 화소(16320×12240) 사진은 원본으로 풀면 800MB 라 실패하거나 화면이 죽었다.
 * 투명한 부분을 지키는 WebP 로, 못 만드는 브라우저면 JPEG 로. 그림이 아니거나 못 읽으면 throw, 풀 메모리가 없으면 ImageTooLargeError
 */
export async function fitImage(file: File, max: number): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('not an image')
  const natural = await naturalSize(file)
  const { width, height } = fitSize(natural.width, natural.height, max)
  let bmp: ImageBitmap
  try {
    bmp = await createImageBitmap(file, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' })
  } catch {
    throw new ImageTooLargeError('image too large')
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new ImageTooLargeError('no 2d context')
  ctx.drawImage(bmp, 0, 0, width, height)
  bmp.close()
  const webp = canvas.toDataURL('image/webp', 0.82)
  // shortcut: JPEG 로 떨어지면 투명한 부분이 검게 된다, WebP 를 못 만드는 브라우저가 많아지면 PNG 로
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.82)
}
