// The one place to set the version. For every update, raise "version" and add a note at the top of the list.
// People see the newest notes when an update is ready, and the whole list under Help > What's new.
// A note can be plain text for everyone, or { admin: '...' } or { child: '...' } for just one kind of user.
self.APP = {
  id: 'chore-pay',
  version: '6.0.0',
  notes: [
    { version: '6.0.0', date: 'December 25, 2026', items: [
      { child: 'Send an idea or report a problem from Home, and see the answer in the app.' },
      { admin: 'Children can send app requests. New ones show on Review, where you can answer them.' },
      'When an update is ready, you see what it adds first. Update now, or choose Later.',
      'Help now has What\u2019s new, and steps for putting the app on your phone.'
    ] },
    { version: '5.0.0', date: 'December 23, 2026', items: [
      'A quick walkthrough you can run anytime from Help.',
      { admin: 'A setup wizard for work, rates, children and the pay reminder.' },
      'Dark mode that follows your phone, and better layouts for large text.'
    ] },
    { version: '4.0.0', date: 'December 23, 2026', items: [
      'A calendar that shows assigned, finished and paid work in different colors.',
      'Filters for the calendar and every list.'
    ] }
  ]
};
