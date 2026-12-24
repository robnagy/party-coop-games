#import "NodeRunner.h"
#include <NodeMobile/NodeMobile.h>
#include <cstdlib>
#include <cstring>
#include <string>

@implementation NodeRunner

+ (void)startScript:(NSString *)path {
  NSThread *thread = [[NSThread alloc] initWithBlock:^{
    // libuv needs all the arguments next to each other in memory.
    std::string script = path.fileSystemRepresentation;
    char *args = (char *)calloc(5 + script.size() + 1, 1);
    memcpy(args, "node", 4);
    memcpy(args + 5, script.data(), script.size());
    char *argv[] = { args, args + 5, nullptr };
    int code = node_start(2, argv);
    NSLog(@"Node stopped with code %d", code);
  }];
  // The nodejs-mobile guide recommends 2 MB of stack.
  thread.stackSize = 2 * 1024 * 1024;
  [thread start];
}

@end
