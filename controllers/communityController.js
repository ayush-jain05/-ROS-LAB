const postModel = require('../models/post-model');
const userModel = require('../models/user-model');

async function getCommunity(req, res) {
    try {
        const posts = await postModel
            .find()
            .populate('author', 'firstname lastname profilePicture _id')
            .populate('likes', 'firstname lastname _id')
            .populate('dislikes', 'firstname lastname _id')
            .sort({ createdAt: -1 });

        res.render('community', {
            user: req.user || null,
            posts,
            success: req.flash('success'),
            error: req.flash('error')
        });
    } catch (err) {
        console.error('getCommunity error:', err);
        req.flash('error', 'Could not load posts. Please try again.');
        res.redirect('/');
    }
}

/**
 * POST /community/creat
 */
async function createPost(req, res) {
    try {
        const { content } = req.body;

        if (!content || content.trim().length === 0) {
            req.flash('error', 'Post content cannot be empty.');
            return res.redirect('/community');
        }

        if (content.trim().length > 2000) {
            req.flash('error', 'Post cannot exceed 2000 characters.');
            return res.redirect('/community');
        }

        const newPost = await postModel.create({
            author: req.user._id,
            content: content.trim()
        });

        await userModel.findByIdAndUpdate(req.user._id, {
            $push: { posts: newPost._id }
        });

        req.flash('success', 'Post published successfully!');
        res.redirect('/community');
    } catch (err) {
        console.error('createPost error:', err);
        req.flash('error', 'Could not publish post. Please try again.');
        res.redirect('/community');
    }
}

/**
 * POST /community/:id/like (API Endpoint)
 */
async function likePost(req, res) {
    try {
        const postId = req.params.id;
        const userId = req.user._id;

        const post = await postModel.findById(postId);
        if (!post) return res.status(404).json({ error: 'Post not found.' });

        const alreadyLiked = post.likes.some(id => id.equals(userId));

        // Define atomic update query
        let updateQuery = alreadyLiked
            ? { $pull: { likes: userId } } // Toggle off
            : { $addToSet: { likes: userId }, $pull: { dislikes: userId } }; // Toggle on, remove dislike

        // Apply update and populate the user data for the frontend
        const updatedPost = await postModel.findByIdAndUpdate(postId, updateQuery, { new: true })
            .populate('likes', 'firstname lastname _id')
            .populate('dislikes', 'firstname lastname _id');

        res.json({
            success: true,
            likeCount: updatedPost.likes.length,
            dislikeCount: updatedPost.dislikes.length,
            userLiked: !alreadyLiked,
            userDisliked: false,
            likes: updatedPost.likes,       // <-- NEW: Send populated array
            dislikes: updatedPost.dislikes  // <-- NEW: Send populated array
        });
    } catch (err) {
        console.error('likePost error:', err);
        res.status(500).json({ error: 'Server error' });
    }
}

/**
 * POST /community/:id/dislike (API Endpoint)
 */
async function dislikePost(req, res) {
    try {
        const postId = req.params.id;
        const userId = req.user._id;

        const post = await postModel.findById(postId);
        if (!post) return res.status(404).json({ error: 'Post not found.' });

        const alreadyDisliked = post.dislikes.some(id => id.equals(userId));

        // Define atomic update query
        let updateQuery = alreadyDisliked
            ? { $pull: { dislikes: userId } } // Toggle off
            : { $addToSet: { dislikes: userId }, $pull: { likes: userId } }; // Toggle on, remove like

        // Apply update and populate the user data for the frontend
        const updatedPost = await postModel.findByIdAndUpdate(postId, updateQuery, { new: true })
            .populate('likes', 'firstname lastname _id')
            .populate('dislikes', 'firstname lastname _id');

        res.json({
            success: true,
            likeCount: updatedPost.likes.length,
            dislikeCount: updatedPost.dislikes.length,
            userLiked: false, 
            userDisliked: !alreadyDisliked,
            likes: updatedPost.likes,       // <-- NEW: Send populated array
            dislikes: updatedPost.dislikes  // <-- NEW: Send populated array
        });
    } catch (err) {
        console.error('dislikePost error:', err);
        res.status(500).json({ error: 'Server error' });
    }
}

async function editPost(req, res) {
    try {
        const { content } = req.body;
        const post = await postModel.findById(req.params.id);

        if (!post) return res.status(404).json({ success: false, error: 'Post not found.' });

        // Authorization Guard: Only author can edit
        if (post.author.toString() !== req.user._id.toString()) {
            return res.status(403).json({ success: false, error: 'Unauthorized to edit this post.' });
        }

        if (!content || content.trim().length === 0) {
            return res.status(400).json({ success: false, error: 'Post content cannot be empty.' });
        }
        if (content.trim().length > 2000) {
            return res.status(400).json({ success: false, error: 'Post cannot exceed 2000 characters.' });
        }

        post.content = content.trim();
        await post.save();

        res.json({ success: true, newContent: post.content });
    } catch (err) {
        console.error('editPost error:', err);
        res.status(500).json({ success: false, error: 'Server error while editing.' });
    }
}

async function deletePost(req, res) {
    try {
        const post = await postModel.findById(req.params.id);
        
        if (!post) return res.status(404).json({ success: false, error: 'Post not found.' });

        // Authorization Guard: Only author can delete
        if (post.author.toString() !== req.user._id.toString()) {
            return res.status(403).json({ success: false, error: 'Unauthorized to delete this post.' });
        }

        // Delete post and remove reference from user
        await postModel.findByIdAndDelete(req.params.id);
        await userModel.findByIdAndUpdate(req.user._id, {
            $pull: { posts: req.params.id }
        });

        res.json({ success: true });
    } catch (err) {
        console.error('deletePost error:', err);
        res.status(500).json({ success: false, error: 'Server error while deleting.' });
    }
}

// UPDATE module.exports to include the new functions
module.exports = { getCommunity, createPost, likePost, dislikePost, editPost, deletePost };