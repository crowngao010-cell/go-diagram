/** 所有释放操作都要运行，最后向调用方报告首个错误。 */
export function releaseAll(tasks: Array<() => void>) {
  const errors: unknown[] = []
  for (const task of tasks) {
    try { task() }
    catch (error) { errors.push(error) }
  }
  if (errors.length) throw errors[0]
}
