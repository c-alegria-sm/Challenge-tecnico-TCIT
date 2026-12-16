const MAX_NAME_LENGTH = 255;
const MAX_DESCRIPTION_LENGTH = 1000;
const MAX_PG_INT4 = 2147483647;

function validateTextField(value, fieldLabel, maxLength) {
  if (typeof value !== 'string') {
    return `${fieldLabel} es obligatorio y debe ser texto`;
  }
  if (value.includes('\0')) {
    return `${fieldLabel} contiene caracteres inválidos`;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return `${fieldLabel} no puede estar vacío`;
  }
  if (trimmed.length > maxLength) {
    return `${fieldLabel} no puede exceder ${maxLength} caracteres`;
  }
  return null;
}

/**
 * Controlador HTTP para los endpoints de posts.
 */
export function createPostsController(postsRepository) {
  return {
    async listPosts(_req, res) {
      const posts = await postsRepository.findAll();
      res.json(posts);
    },

    async createPost(req, res) {
      const body = req.body ?? {};
      const details = {};

      const nameError = validateTextField(body.name, 'El nombre', MAX_NAME_LENGTH);
      if (nameError) details.name = nameError;

      const descriptionError = validateTextField(
        body.description,
        'La descripción',
        MAX_DESCRIPTION_LENGTH
      );
      if (descriptionError) details.description = descriptionError;

      if (Object.keys(details).length > 0) {
        return res.status(400).json({
          error: 'Datos inválidos',
          details,
        });
      }

      const created = await postsRepository.create({
        name: body.name.trim(),
        description: body.description.trim(),
      });
      return res.status(201).json(created);
    },

    async deletePost(req, res) {
      const rawId = req.params.id;
      if (!/^[1-9]\d*$/.test(rawId)) {
        return res.status(400).json({
          error: 'El id del post debe ser un entero positivo válido',
        });
      }

      const id = Number(rawId);
      if (!Number.isSafeInteger(id) || id > MAX_PG_INT4) {
        return res.status(400).json({
          error: 'El id del post debe ser un entero positivo válido',
        });
      }

      const deleted = await postsRepository.deleteById(id);
      if (!deleted) {
        return res.status(404).json({ error: 'Post no encontrado' });
      }

      return res.json(deleted);
    },
  };
}
