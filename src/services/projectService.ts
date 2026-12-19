export type {
  ProjectStatus,
  ProjectPriority,
  ProjectCategory,
  Project,
  CreateProjectInput,
  FileCategory,
  ProjectFile,
  UploadProjectFileInput,
  TaskCategory,
  ProjectLog,
  CreateProjectLogInput,
} from './projects/types'

export {
  MAX_PROJECT_FILE_SIZE_BYTES,
  ALLOWED_FILE_EXTENSIONS,
  BLOCKED_FILE_EXTENSIONS,
  PROJECT_FILE_ACCEPT,
  validateProjectFile,
  validateProjectFileSignature,
} from './projects/fileValidation'

import { projectCoreService } from './projects/projectCoreService'
import { projectFilesService } from './projects/projectFilesService'
import { projectLogsService } from './projects/projectLogsService'

export const projectService = {
  ...projectCoreService,
  ...projectFilesService,
  ...projectLogsService,
}

export default projectService
