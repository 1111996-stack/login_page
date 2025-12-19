const express = require('express');

const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const router = express.Router();

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'user_uploads',
        allowed_formats: ['jpg', 'png', 'jpeg', 'pdf', 'doc', 'docx']
    }
});

const upload = multer({ storage: storage });

const validateRegistration = require('../middlewares/validation');
const authMiddleware = require('../middlewares/authMiddleware');
const userModel = require('../models/user');

router.get('/', (req, res) => {
    res.send('User Routes');
});

router.get('/register', (req, res) => {
    res.render('register');
});

router.post('/register', validateRegistration, async (req, res) => {
    try {
        const { name, email, password } = req.body;

        let user = await userModel.findOne({ email });
        if (user) {
            return res.status(400).send('User already registered.');
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        user = await userModel.create({
            name,
            email,
            password: hashedPassword
        });

        const token = jwt.sign({ email: user.email, userid: user._id }, process.env.JWT_SECRET);
        res.cookie('token', token, { httpOnly: true, secure: false });

        res.redirect('/test/main');
    } catch (err) {
        console.log(err);
        res.status(500).send('Server Error');
    }
});

router.get('/login', (req, res) => {
    res.render('login', { error: null });
});

router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await userModel.findOne({ email });
        if (!user) {
            return res.render('login', { error: 'Invalid email or password' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.render('login', { error: 'Invalid email or password' });
        }

        const token = jwt.sign({ email: user.email, userid: user._id }, process.env.JWT_SECRET);
        res.cookie('token', token, { httpOnly: true, secure: false });

        res.redirect('/test/main');
    } catch (err) {
        console.log(err);
        res.status(500).send(err.message);
    }
});

router.get('/main', authMiddleware, (req, res) => {
    res.render('main');
});

router.get('/logout', (req, res) => {
    res.cookie('token', '');
    res.redirect('/test/login');
});

router.post('/upload', authMiddleware, upload.single('file'), (req, res) => {
    // Cloudinary returns the URL in req.file.path
    res.json({ message: 'File uploaded successfully!', file: req.file, url: req.file.path });
});

module.exports = router;