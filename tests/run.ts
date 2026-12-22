import './spatial.test'
import './components.test'
import './business.test'
import './runtime.test'
import { summary } from './harness'

// 导入即注册用例；顺序即执行顺序
import './schema.test'
import './editing.test'
import './history.test'
import './viewmodel.test'
import './layout.test'
import './registry.test'
import './theme.test'
import './grid.test'
import './router.test'
import './renderer.test'
import './groups.test'
import './interactions.test'
import './export.test'
import './adapters.test'
import './persistence.test'
import './data.test'
import './viewtools.test'
import './demoSource.test'
import './docsPlugins.test'

const result = await summary()
if (result.fail > 0) process.exitCode = 1
