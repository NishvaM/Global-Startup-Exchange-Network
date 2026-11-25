const router = require('express').Router();
const path = require('path');
const fs = require('fs');
const auth = require('../middleware/auth');

// Bundled GSEN learning materials. Only files listed here can be downloaded.
const resources = [
  { id: 'startup-business-plan', title: 'Startup Business Plan Starter', category: 'startup', description: 'A practical structure for explaining your business, customers, operations and financial assumptions.', file: 'startup-business-plan-starter.pdf', format: 'PDF', audience: ['startup'], tags: ['business plan', 'planning'] },
  { id: 'startup-pitch-deck', title: 'Startup Pitch Deck Checklist', category: 'startup', description: 'A slide-by-slide checklist for preparing a clear, evidence-led investor presentation.', file: 'startup-pitch-deck-checklist.pdf', format: 'PDF', audience: ['startup'], tags: ['pitch', 'fundraising'] },
  { id: 'investor-due-diligence', title: 'Investor Due Diligence Checklist', category: 'investor', description: 'A structured starting point for reviewing an early-stage opportunity.', file: 'investor-due-diligence-checklist.pdf', format: 'PDF', audience: ['investor'], tags: ['due diligence', 'review'] },
  { id: 'investor-scorecard', title: 'Startup Evaluation Scorecard', category: 'investor', description: 'A qualitative scorecard to organize evidence, questions and investment discussions.', file: 'investor-startup-evaluation-scorecard.pdf', format: 'PDF', audience: ['investor'], tags: ['evaluation', 'scorecard'] },
  { id: 'mentor-session-planner', title: 'Mentor Session Planner', category: 'mentoring', description: 'A reusable agenda and follow-up sheet for productive mentoring conversations.', file: 'mentor-session-planner.pdf', format: 'PDF', audience: ['mentor', 'startup'], tags: ['mentoring', 'session'] },
  { id: 'mentorship-guide', title: 'Startup Mentorship Guide', category: 'mentoring', description: 'Set expectations, build trust and turn advice into measurable progress.', file: 'startup-mentorship-guide.pdf', format: 'PDF', audience: ['mentor', 'startup'], tags: ['mentoring', 'guide'] },
  { id: 'partnership-proposal', title: 'Local Partnership Proposal Template', category: 'partnership', description: 'An outline for proposing collaboration with a startup, institution or community partner.', file: 'local-partnership-proposal-template.pdf', format: 'PDF', audience: ['localpartner', 'startup'], tags: ['partnership', 'proposal'] },
  { id: 'networking-playbook', title: 'Networking & Collaboration Playbook', category: 'partnership', description: 'Move from introductions to meaningful local collaborations with clear next steps.', file: 'networking-collaboration-playbook.pdf', format: 'PDF', audience: ['localpartner', 'startup', 'investor', 'mentor'], tags: ['networking', 'collaboration'] }
];

router.use(auth);
router.get('/', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(resources.map(({ file, ...resource }) => ({ ...resource, downloadUrl: `/api/resources/${resource.id}/download` })));
});
router.get('/:id/download', (req, res) => {
  const resource = resources.find(item => item.id === req.params.id);
  if (!resource) return res.status(404).json({ error: 'Resource not found.' });
  const filePath = path.join(__dirname, '..', 'resources', resource.file);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'This resource file is currently unavailable.' });
  res.download(filePath, resource.file, error => { if (error && !res.headersSent) res.status(500).json({ error: 'Could not download this resource.' }); });
});
module.exports = router;
