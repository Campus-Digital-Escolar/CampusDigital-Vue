export interface Login {
    login: string
    password: string
}
export interface SessionData {
    token: string
    user: User
}
export interface User {
    id: number
    name: string
    lastname: string
    email: string
    username?: string
    role: Role
}
export interface Role {
    id: number
    name: string
}
