import { Request, Response, NextFunction } from 'express'
import { z } from 'zod'
import * as authService from '../services/authService'
import { AuthRequest, clearAuthCookie, setAuthCookie } from '../middleware/auth'
import { AppError } from '../middleware/errorHandler'

const registerSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(128),
  displayName: z.string().min(1).max(100),
})

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
})

function sendAuthSession(req: Request, res: Response, result: { user: object; token: string }) {
  if (req.headers?.['x-auth-transport'] === 'bearer') {
    clearAuthCookie(res)
    res.set('Cache-Control', 'no-store')
    res.json({ success: true, data: { user: result.user, token: result.token } })
    return
  }

  setAuthCookie(res, result.token)
  res.json({ success: true, data: { user: result.user } })
}

export async function registerHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = registerSchema.parse(req.body)
    const result = await authService.register(
      validated.username,
      validated.email,
      validated.password,
      validated.displayName
    )

    sendAuthSession(req, res.status(201), result)
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new AppError(400, error.errors[0].message))
    } else {
      next(error)
    }
  }
}

export async function loginHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = loginSchema.parse(req.body)
    const result = await authService.login(validated.email, validated.password)

    sendAuthSession(req, res, result)
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new AppError(400, error.errors[0].message))
    } else {
      next(error)
    }
  }
}

export async function meHandler(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.userId) {
      throw new AppError(401, 'Unauthorized')
    }

    const user = await authService.getCurrentUser(req.userId)

    res.json({
      success: true,
      data: user,
    })
  } catch (error) {
    next(error)
  }
}

export async function googleLoginHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const credential = req.body?.credential
    if (typeof credential !== 'string' || !credential) throw new AppError(401, 'Google credential is required')

    const result = await authService.googleLogin(credential)
    sendAuthSession(req, res, result)
  } catch (error) {
    next(error)
  }
}

export async function logoutHandler(_req: Request, res: Response, _next: NextFunction) {
  clearAuthCookie(res)
  res.json({
    success: true,
    message: 'Logged out successfully',
  })
}

export async function logoutAllHandler(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.userId) throw new AppError(401, 'Unauthorized')
    await authService.revokeAllSessions(req.userId)
    clearAuthCookie(res)
    res.json({
      success: true,
      message: 'Logged out from all devices successfully',
    })
  } catch (error) {
    next(error)
  }
}

export async function devLoginHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = req.body
    if (!email) throw new AppError(400, 'Email is required')

    const result = await authService.devLogin(email)
    sendAuthSession(req, res, result)
  } catch (error) {
    next(error)
  }
}
