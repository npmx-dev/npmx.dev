export const SCENE_WIDTH = 720
export const SCENE_HEIGHT = 480

export const SANTA_SACK = { x: 375.3, y: 207.6 }

export const PRESENT_SLOTS: PresentSlot[] = [
  { x: 344, y: 338, width: 16, height: 12, box: '#d8312f', ribbon: '#ffd66b', isDropped: true },
  { x: 316, y: 370, width: 26, height: 16, box: '#3a9b8f', ribbon: '#ff8fd0' },
  { x: 344, y: 370, width: 30, height: 18, box: '#8a5fc9', ribbon: '#fbf6ee' },
  { x: 376, y: 370, width: 24, height: 15, box: '#f4c34f', ribbon: '#d8312f' },
  { x: 402, y: 371, width: 18, height: 12, box: '#ff8fd0', ribbon: '#fbf6ee' },
  { x: 328, y: 352, width: 22, height: 14, box: '#f08a5d', ribbon: '#fbf6ee' },
  { x: 356, y: 352, width: 20, height: 13, box: '#e0483e', ribbon: '#f4c34f' },
  { x: 606, y: 412, width: 15, height: 13, box: '#2f8a57', ribbon: '#ff5f57', align: 'end' },
  { x: 551, y: 312, width: 11, height: 9, box: '#6cb8ff', ribbon: '#fbf6ee', align: 'end' },
]

export interface PresentSlot {
  align?: 'center' | 'end'
  box: string
  height: number
  isDropped?: boolean
  ribbon: string
  width: number
  x: number
  y: number
}
