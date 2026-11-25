
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');

const TYPES = ['startup', 'investor', 'mentor', 'localpartner'];

function profileFromBody(body, type) {
    const common = {
        email: String(
            body.email ||
            body.investorEmail ||
            body.mentorEmail ||
            body.partnerEmail ||
            ''
        ).trim().toLowerCase(),

        password:
            body.password ||
            body.investorPassword ||
            body.mentorPassword ||
            body.partnerPassword
    };

    if (type === 'startup') {
        return {
            ...common,
            name: body.companyName,
            company_name: body.companyName,
            industry: body.industry,
            stage: body.stage,
            funding_needed: body.fundingNeeded || null
        };
    }

    if (type === 'investor') {
        return {
            ...common,
            name: body.investorName,
            investment_focus: body.investmentFocus,
            investment_range: body.investmentRange
        };
    }

    if (type === 'mentor') {
        return {
            ...common,
            name: body.mentorName,
            expertise: body.expertise,
            experience_years: body.experience
        };
    }

    return {
        ...common,
        name: body.partnerCompanyName,
        company_name: body.partnerCompanyName,
        country: body.country,
        services_offered: body.services
    };
}


// ================================
// REGISTER
// ================================

router.post('/register', async (req, res) => {
    try {
        const type = String(req.body.userType || '').toLowerCase();

        if (!TYPES.includes(type)) {
            return res.status(400).json({
                error: 'Choose a valid account type.'
            });
        }

        const profile = profileFromBody(req.body, type);

        if (!profile.email || !profile.password || !profile.name) {
            return res.status(400).json({
                error: 'Please complete all required fields.'
            });
        }

        if (String(profile.password).length < 8) {
            return res.status(400).json({
                error: 'Password must contain at least 8 characters.'
            });
        }

        const password_hash = await bcrypt.hash(
            String(profile.password),
            12
        );

        // Convert every optional missing field to SQL NULL
        const params = [
            profile.name ?? null,
            profile.company_name ?? null,
            profile.email ?? null,
            password_hash,
            type,
            profile.industry ?? null,
            profile.stage ?? null,
            profile.funding_needed ?? null,
            profile.investment_focus ?? null,
            profile.investment_range ?? null,
            profile.expertise ?? null,
            profile.experience_years ?? null,
            profile.country ?? null,
            profile.services_offered ?? null
        ];

        const [result] = await db.execute(
            `INSERT INTO users
            (
                name,
                company_name,
                email,
                password_hash,
                type,
                industry,
                stage,
                funding_needed,
                investment_focus,
                investment_range,
                expertise,
                experience_years,
                country,
                services_offered
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            params
        );

        return res.status(201).json({
            message: 'Registration successful.',
            userId: result.insertId
        });

    } catch (error) {

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                error: 'An account with this email already exists.'
            });
        }

        console.error('Registration error:', error);

        return res.status(500).json({
            error: 'Could not create your account.'
        });
    }
});


// ================================
// LOGIN
// ================================

router.post('/login', async (req, res) => {
    try {
        const email = String(req.body.email || '')
            .trim()
            .toLowerCase();

        const password = String(req.body.password || '');

        if (!email || !password) {
            return res.status(400).json({
                error: 'Email and password are required.'
            });
        }

        const [rows] = await db.execute(
            `SELECT id, name, email, password_hash, type
             FROM users
             WHERE email = ?
             LIMIT 1`,
            [email]
        );

        if (
            !rows.length ||
            !(await bcrypt.compare(password, rows[0].password_hash))
        ) {
            return res.status(401).json({
                error: 'Email or password is incorrect.'
            });
        }

        const user = rows[0];

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
                userType: user.type
            },
            process.env.JWT_SECRET || 'change-this-secret-before-deploying',
            {
                expiresIn: '24h'
            }
        );

        return res.json({
            token,
            userType: user.type,
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error('Login error:', error);

        return res.status(500).json({
            error: 'Could not log in right now.'
        });
    }
});

module.exports = router;
