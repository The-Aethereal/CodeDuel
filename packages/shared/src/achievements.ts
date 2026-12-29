export const ACHIEVEMENTS = {
  first_blood: { name: 'First touch', description: 'Get your first accepted solution.' },
  ten_solved: { name: 'Finding range', description: 'Solve 10 different problems.' },
  fifty_solved: { name: 'Salle regular', description: 'Solve 50 different problems.' },
  first_win: { name: 'Opening bout', description: 'Win a duel.' },
  ten_wins: { name: 'Seasoned blade', description: 'Win 10 duels.' },
  win_streak_5: { name: 'Unanswered', description: 'Win 5 duels in a row.' },
  giant_slayer: { name: 'Upset', description: 'Beat an opponent rated at least 150 points higher.' },
  speedrun: { name: 'Flèche', description: 'Win a duel in under three minutes.' },
  one_shot: { name: 'Clean touch', description: 'Win a duel with your first submission.' },
  polyglot: { name: 'Three weapons', description: 'Get accepted in three different languages.' },
  week_streak: { name: 'Daily drill', description: 'Solve a new problem seven days in a row.' },
} as const;
export type AchievementId = keyof typeof ACHIEVEMENTS;
