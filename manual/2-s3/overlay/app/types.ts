export interface Note {
  id: string
  catName: string
  title: string
  body: string
  photoUrl: string | null
  photoAlt: string | null
  photoFileId: string | null
  createdAt: string
}

export interface NewNote {
  catName: string
  title: string
  body: string
  photo: File | null
  photoAlt: string
}
