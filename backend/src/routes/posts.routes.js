import { Router } from 'express';

/**
 * Enrutador REST para /posts.
 */
export function createPostsRouter(postsController) {
  const router = Router();

  router.get('/', postsController.listPosts);
  router.post('/', postsController.createPost);
  router.delete('/:id', postsController.deletePost);

  return router;
}
