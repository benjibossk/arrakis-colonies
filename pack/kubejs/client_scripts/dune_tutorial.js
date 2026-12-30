// The vanilla tutorial covered the banners of the oath screen, and "punch a tree" has no sense on Arrakis:
// the guide and the quests teach the pack.
ClientEvents.loggedIn(e => Client.getTutorial().setStep('none'))
