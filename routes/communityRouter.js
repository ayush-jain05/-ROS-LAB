const express = require('express');
const router = express.Router();
const isLoggedin = require('../middlewares/isLoggedin');
const communityController = require('../controllers/communityController');

// Community feed — public (guests can view but not post/vote)
router.get('/', isLoggedin, communityController.getCommunity);

// Create a post — requires login
router.post('/create', isLoggedin, communityController.createPost);

// Like / Dislike — requires login
router.post('/:id/like', isLoggedin, communityController.likePost);
router.post('/:id/dislike', isLoggedin, communityController.dislikePost);

// NEW ROUTES: Edit and Delete
router.post('/:id/edit', isLoggedin, communityController.editPost);
router.post('/:id/delete', isLoggedin, communityController.deletePost);

module.exports = router;
