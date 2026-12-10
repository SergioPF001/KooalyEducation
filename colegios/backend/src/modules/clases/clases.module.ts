import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClaseEnVivo } from './infrastructure/entities/clase-en-vivo.entity';
import { GoogleAuthService } from './infrastructure/google-auth.service';
import { GoogleCalendarService } from './infrastructure/google-calendar.service';
import { GoogleMeetService } from './infrastructure/google-meet.service';
import { MonitorClasesService } from './application/monitor-clases.service';
import { ClasesService } from './application/clases.service';
import { GoogleWorkspaceService } from './application/google-workspace.service';
import { ClasesController } from './interface/clases.controller';
import { GoogleWorkspaceController } from './interface/google-workspace.controller';

/**
 * Clases en vivo: la reunión de Google Meet de una asignación. El docente la
 * crea con un botón y el alumno se une con otro; la clase dura lo que el
 * docente está dentro (`MonitorClasesService`). Con Google solo hablan los
 * servicios de `infrastructure/`.
 */
@Module({
  imports: [TypeOrmModule.forFeature([ClaseEnVivo])],
  controllers: [ClasesController, GoogleWorkspaceController],
  providers: [
    ClasesService,
    GoogleWorkspaceService,
    MonitorClasesService,
    GoogleAuthService,
    GoogleCalendarService,
    GoogleMeetService,
  ],
})
export class ClasesModule {}
