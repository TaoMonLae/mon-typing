#ifndef MON_CORE_H
#define MON_CORE_H

#include <stdbool.h>
#include <stdint.h>

typedef struct MonSession MonSession;

MonSession *mon_session_create(const char *options, const char *saved);
void mon_session_free(MonSession *session);
int32_t mon_press(MonSession *session, const char *code, bool shifted, double now);
void mon_erase(MonSession *session);
void mon_pause(MonSession *session, double now);
void mon_go_to(MonSession *session, uintptr_t line, double now);
void mon_restart_line(MonSession *session, double now);
double mon_elapsed(const MonSession *session, double now);
char *mon_state_json(const MonSession *session);
char *mon_snapshot_json(const MonSession *session);
void mon_string_free(char *json);

#endif
