import { Injectable, type ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/** WebSocket tiene sus propios límites y no dispone de req/res HTTP. */
@Injectable()
export class LimiteHttpGuard extends ThrottlerGuard {
  override canActivate(contexto: ExecutionContext): Promise<boolean> {
    return contexto.getType() === 'http'
      ? super.canActivate(contexto)
      : Promise.resolve(true);
  }
}
