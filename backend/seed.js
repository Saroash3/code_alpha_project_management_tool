require('dotenv').config();
const connectDB = require('./src/config/db');
const User = require('./src/models/User');
const Project = require('./src/models/Project');
const Task = require('./src/models/Task');
const Comment = require('./src/models/Comment');
const Notification = require('./src/models/Notification');

const PASSWORD = 'Boardflow123';

const USERS = [
  { name: 'Abdullah Khan', email: 'abdullah@boardflow.test', avatarColor: '#d4ff3f' },
  { name: 'Ayesha Siddiqui', email: 'ayesha@boardflow.test', avatarColor: '#ff5b8d' },
  { name: 'Bilal Ahmed', email: 'bilal@boardflow.test', avatarColor: '#4f7cff' },
  { name: 'Fatima Malik', email: 'fatima@boardflow.test', avatarColor: '#34d399' },
  { name: 'Hamza Raza', email: 'hamza@boardflow.test', avatarColor: '#fbbf24' },
];

function daysFromNow(n) {
  return new Date(Date.now() + n * 24 * 60 * 60 * 1000);
}

async function run() {
  await connectDB();

  console.log('Clearing existing data...');
  await Promise.all([
    Notification.deleteMany({}),
    Comment.deleteMany({}),
    Task.deleteMany({}),
    Project.deleteMany({}),
    User.deleteMany({}),
  ]);

  console.log('Creating users...');
  const users = {};
  for (const u of USERS) {
    const user = await User.create({ ...u, password: PASSWORD });
    users[u.name] = user;
  }
  const [abdullah, ayesha, bilal, fatima, hamza] = USERS.map((u) => users[u.name]);

  console.log('Creating projects...');
  const website = await Project.create({
    name: 'Website Redesign',
    description: 'Revamp the marketing site with the new brand system.',
    owner: abdullah._id,
    members: [ayesha._id, bilal._id],
  });

  const mobileApp = await Project.create({
    name: 'Mobile App Launch',
    description: 'Ship v1 of the BoardFlow mobile app to the App Store and Play Store.',
    owner: ayesha._id,
    members: [abdullah._id, fatima._id, hamza._id],
  });

  const marketing = await Project.create({
    name: 'Marketing Campaign Q3',
    description: 'Plan and run the Q3 product launch campaign.',
    owner: bilal._id,
    members: [abdullah._id, fatima._id],
  });

  console.log('Creating tasks...');
  const taskDefs = [
    // Website Redesign
    { project: website, title: 'Audit current site structure', status: 'done', priority: 'medium', assignee: ayesha, createdBy: abdullah, dueDate: daysFromNow(-6) },
    { project: website, title: 'Design new homepage hero', status: 'done', priority: 'high', assignee: bilal, createdBy: abdullah, dueDate: daysFromNow(-2), description: 'Follow the new brand guidelines and lime accent palette.' },
    { project: website, title: 'Build responsive nav component', status: 'in-progress', priority: 'high', assignee: ayesha, createdBy: abdullah, dueDate: daysFromNow(2) },
    { project: website, title: 'Write new pricing page copy', status: 'todo', priority: 'medium', assignee: bilal, createdBy: abdullah, dueDate: daysFromNow(5) },
    { project: website, title: 'Fix mobile menu overlap bug', status: 'todo', priority: 'high', assignee: abdullah, createdBy: ayesha, dueDate: daysFromNow(-1), description: 'Overdue — nav overlaps hero on narrow viewports.' },

    // Mobile App Launch
    { project: mobileApp, title: 'Finalize onboarding flow', status: 'done', priority: 'high', assignee: hamza, createdBy: ayesha, dueDate: daysFromNow(-4) },
    { project: mobileApp, title: 'Integrate push notifications', status: 'in-progress', priority: 'high', assignee: fatima, createdBy: ayesha, dueDate: daysFromNow(3) },
    { project: mobileApp, title: 'App Store screenshots & copy', status: 'in-progress', priority: 'medium', assignee: hamza, createdBy: ayesha, dueDate: daysFromNow(4) },
    { project: mobileApp, title: 'Set up crash reporting', status: 'todo', priority: 'low', assignee: abdullah, createdBy: ayesha, dueDate: daysFromNow(9) },
    { project: mobileApp, title: 'Submit for App Store review', status: 'todo', priority: 'high', assignee: ayesha, createdBy: ayesha, dueDate: daysFromNow(12) },

    // Marketing Campaign Q3
    { project: marketing, title: 'Draft launch announcement email', status: 'done', priority: 'medium', assignee: fatima, createdBy: bilal, dueDate: daysFromNow(-8) },
    { project: marketing, title: 'Book influencer partnerships', status: 'in-progress', priority: 'medium', assignee: abdullah, createdBy: bilal, dueDate: daysFromNow(6) },
    { project: marketing, title: 'Design social media assets', status: 'todo', priority: 'low', assignee: fatima, createdBy: bilal, dueDate: daysFromNow(7) },
    { project: marketing, title: 'Renew ad budget approval', status: 'todo', priority: 'high', assignee: bilal, createdBy: bilal, dueDate: daysFromNow(-3), description: 'Overdue — waiting on finance sign-off.' },
  ];

  const tasksByProject = {};
  for (const def of taskDefs) {
    const list = tasksByProject[def.project._id] || [];
    const task = await Task.create({
      project: def.project._id,
      title: def.title,
      description: def.description || '',
      status: def.status,
      priority: def.priority,
      assignee: def.assignee._id,
      createdBy: def.createdBy._id,
      dueDate: def.dueDate,
      position: list.length,
    });
    list.push(task);
    tasksByProject[def.project._id] = list;
  }

  console.log('Creating comments...');
  const navTask = await Task.findOne({ title: 'Build responsive nav component' });
  await Comment.create([
    { task: navTask._id, author: abdullah._id, text: 'Looking good so far — can we test on iPad width too?' },
    { task: navTask._id, author: ayesha._id, text: 'Yep, adding that breakpoint now.' },
  ]);

  const pushTask = await Task.findOne({ title: 'Integrate push notifications' });
  await Comment.create([
    { task: pushTask._id, author: hamza._id, text: 'FCM keys are in the shared vault, ping me if you need access.' },
  ]);

  console.log('Creating notifications...');
  await Notification.create([
    { user: ayesha._id, type: 'project-invite', message: 'Abdullah Khan added you to project "Website Redesign"', project: website._id, read: true },
    { user: bilal._id, type: 'project-invite', message: 'Abdullah Khan added you to project "Website Redesign"', project: website._id, read: true },
    { user: fatima._id, type: 'task-assigned', message: 'Bilal Ahmed assigned you to "Draft launch announcement email"', project: marketing._id, task: (await Task.findOne({ title: 'Draft launch announcement email' }))._id, read: true },
    { user: abdullah._id, type: 'new-comment', message: 'Ayesha Siddiqui commented on "Build responsive nav component"', project: website._id, task: navTask._id, read: false },
    { user: abdullah._id, type: 'task-assigned', message: 'Ayesha Siddiqui assigned you to "Fix mobile menu overlap bug"', project: website._id, task: (await Task.findOne({ title: 'Fix mobile menu overlap bug' }))._id, read: false },
    { user: fatima._id, type: 'task-assigned', message: 'Ayesha Siddiqui assigned you to "Integrate push notifications"', project: mobileApp._id, task: pushTask._id, read: false },
  ]);

  console.log('\nSeed complete.\n');
  console.log('Login credentials (all use the same password):');
  console.log(`  password: ${PASSWORD}\n`);
  for (const u of USERS) {
    console.log(`  ${u.email}  —  ${u.name}`);
  }

  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
