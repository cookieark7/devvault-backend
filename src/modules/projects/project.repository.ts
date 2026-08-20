import { prisma } from '../../config/database';

export const projectRepository = {
  listProjects() {
    return prisma.project.findMany({ orderBy: { name: 'asc' } });
  },

  findProjectById(id: string) {
    return prisma.project.findUnique({ where: { id } });
  },

  listDocs(projectId: string) {
    return prisma.projectDoc.findMany({
      where: { projectId },
      orderBy: { relPath: 'asc' },
    });
  },

  findDoc(projectId: string, docId: string) {
    return prisma.projectDoc.findFirst({ where: { id: docId, projectId } });
  },
};
