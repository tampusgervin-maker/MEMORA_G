export type Note = {
  id: string
  title: string
  body: string
  createdAt: Date
  updatedAt: Date
}

export type UserRecord = {
  id: string
  name: string
  email: string
  joinedAt: Date
  notes: Note[]
}
