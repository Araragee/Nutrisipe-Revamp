import { Router } from 'express'
import { authenticate, optionalAuthenticate } from '../middleware/auth'
import { uploadCookedPhoto } from '../middleware/upload'
import * as commentsController from '../controllers/commentsController'

const router = Router()

router.get('/post/:postId', optionalAuthenticate, commentsController.getCommentsByPostHandler)

router.post('/', authenticate, commentsController.createCommentHandler)

router.post('/cooked', authenticate, uploadCookedPhoto.single('photo'), commentsController.createCookedCommentHandler)

router.put('/:commentId', authenticate, commentsController.updateCommentHandler)

router.delete('/:commentId', authenticate, commentsController.deleteCommentHandler)

export default router
