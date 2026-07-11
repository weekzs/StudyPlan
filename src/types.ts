export type Book = {
  id: string;
  title: string;
  totalPages: number;
  colorIndex: number;
  /** 当前正在记录的轮次，1-based。开启新一轮时递增。 */
  currentRound: number;
  /** 可选分类名（如"数学"、"英语"、"专业课"），用于在书架页分组。空字符串/未设置 = 未分类。 */
  category?: string | null;
  /** 暂停完成日期预测；阅读记录、截止日期和学习足迹仍正常保留。 */
  predictionPaused: boolean;
  timelineHidden: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProgressEntry = {
  id: string;
  bookId: string;
  date: string;
  page: number;
  dailyPages: number;
  dailyPagesMode: "auto" | "manual";
  manualDailyPages?: number;
  baselinePage?: number;
  /** 第几轮（1-based）。同一本书可以多次重读/复习，每完成一轮可以开启下一轮。 */
  round: number;
  createdAt: string;
  updatedAt: string;
};

export type ExamCountdown = {
  title: string;
  targetDate: string;
  updatedAt: string;
};

export type DailyPlan = {
  id: string;
  date: string;
  title: string;
  bookId: string | null;
  isDone: boolean;
  isImportant: boolean;
  createdAt: string;
  updatedAt: string;
};

export type RecurringPlan = {
  id: string;
  title: string;
  bookId: string | null;
  isActive: boolean;
  isImportant: boolean;
  startDate: string;
  endedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type RecurringPlanLog = {
  id: string;
  recurringPlanId: string;
  date: string;
  isDone: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StudyNote = {
  id: string;
  title: string;
  body: string;
  colorIndex: number;
  bookId: string | null;
  assetIds: string[];
  /** 可选截止日期。设置后便签会按截止日排序、显示倒计时、紧急时高亮。 */
  dueDate?: string | null;
  /** 截止日相关的便签是否已完成（已完成的便签会变灰、移到最后）。 */
  isDone?: boolean;
  /** 是否已归档。归档后从主列表隐藏，可在归档区查看或恢复。 */
  isArchived?: boolean;
  /** 归档时间戳（ISO）。 */
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type RoundGoal = {
  id: string;
  bookId: string;
  round: number;
  deadline: string;
  createdAt: string;
  updatedAt: string;
};

export type StudyAsset = {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  extension: "jpg" | "png" | "webp";
  originalPath: string;
  thumbPath: string;
  createdAt: string;
};

export type StudyRecord = {
  id: string;
  date: string;
  title: string;
  note: string;
  bookId: string | null;
  dailyPlanId: string | null;
  recurringPlanId: string | null;
  assetIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type StudyRecordProgress = {
  bookId: string;
  page: number;
  manualDailyPages?: number | null;
};

export type BookPeriodRange = "week" | "7d" | "month" | "30d";

export type BookPeriodDay = {
  date: string;
  pages: number;
  hasReading: boolean;
  donePlans: number;
  totalPlans: number;
  recordCount: number;
};

export type BookPeriodStats = {
  range: BookPeriodRange;
  startDate: string;
  endDate: string;
  days: BookPeriodDay[];
  totalPages: number;
  activeDays: number;
  averagePagesPerDay: number;
  averagePagesPerActiveDay: number;
  donePlans: number;
  totalPlans: number;
  planCompletionPercent: number | null;
  recordCount: number;
};

export type AppData = {
  version: 10;
  /** 服务端维护的乐观并发版本；客户端不得自行递增。 */
  readonly revision: number;
  books: Book[];
  entries: ProgressEntry[];
  examCountdown: ExamCountdown;
  dailyPlans: DailyPlan[];
  recurringPlans: RecurringPlan[];
  recurringPlanLogs: RecurringPlanLog[];
  notes: StudyNote[];
  roundGoals: RoundGoal[];
  studyAssets: StudyAsset[];
  studyRecords: StudyRecord[];
};

export type BookStats = {
  book: Book;
  currentPage: number;
  progressPercent: number;
  remainingPages: number;
  todayPages: number;
  todayEntry: ProgressEntry | null;
  latestEntry: ProgressEntry | null;
  isComplete: boolean;
  predictionPaused: boolean;
  projectedDays: number | null;
  completionDate: string | null;
  completionKind: "actual" | "projected" | null;
  averageDailyPages: number;
  /** 当前轮次（来自 book.currentRound）。 */
  currentRound: number;
  /** 已完成的轮次数（看完整本算一轮，可以开启下一轮）。 */
  completedRounds: number;
  /** 历次复习汇总：每轮的开始日、结束日、总天数。已完成 + 进行中。 */
  rounds: BookRound[];
  roundDeadline: string | null;
  daysToDeadline: number | null;
  dailyRequiredPages: number | null;
  deadlineStatus: "none" | "active" | "due-today" | "overdue" | "complete";
};

export type BookRound = {
  round: number;
  startDate: string | null;
  endDate: string | null;
  isComplete: boolean;
  /** 该轮记录的最大页码。 */
  maxPage: number;
  /** 该轮的活跃天数（有进度增量的天数）。 */
  activeDays: number;
};

/** 一天的学习快照。聚合该日所有书的进度记录与计划完成情况。 */
export type StudyDay = {
  date: string;
  /** 该日所有阅读记录（含每本书的页数增量、所属轮次）。 */
  entries: ProgressEntry[];
  /** 该日合计新增页数。 */
  totalPages: number;
  /** 该日有阅读记录的不同书籍数。 */
  bookCount: number;
  /** 该日完成的日常计划数（仅日常计划）。 */
  doneDailyPlans: number;
  /** 该日已添加的日常计划总数。 */
  totalDailyPlans: number;
  /** 该日完成的每日习惯数。 */
  doneRecurring: number;
  /** 该日有效的（已启动 + 未停用）每日习惯数。 */
  totalRecurring: number;
  /** 该日是否被视为"学习日"：阅读 / 计划 / 习惯任一有完成动作。 */
  hasActivity: boolean;
};

/** 整体学习统计概览。 */
export type StudySummary = {
  /** 累计学习天数（hasActivity 的天数）。 */
  totalDays: number;
  /** 当前连续学习天数（包含今天，否则从昨天往前数）。 */
  currentStreak: number;
  /** 最长连续学习天数。 */
  longestStreak: number;
  /** 累计阅读页数。 */
  totalPages: number;
  /** 活跃日均产页数。 */
  avgPagesPerActiveDay: number;
  /** 第一次记录的日期。 */
  firstDate: string | null;
  /** 最近一次记录的日期。 */
  lastDate: string | null;
  /** 已完成的轮次总数（跨所有书）。 */
  totalRoundsCompleted: number;
};

export type MutationResult =
  | { ok: true; data: AppData }
  | { ok: false; message: string };
